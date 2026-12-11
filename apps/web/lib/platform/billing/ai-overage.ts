/**
 * One-time AI overage pack (€9 / 100 photo analyses).
 * Credits are additive for the current subscription period and never map to FREE.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { AI_OVERAGE_100, STRIPE_AI_OVERAGE_ENV_KEY } from "./commercial-packages";
import { getBillingCustomer } from "./billing.service";
import { getStripeClient } from "./stripe.client";
import { checkoutRequest } from "./checkout-request";
import { resolveStripePriceMapping } from "./stripe-plan-mapping";
import { getLimitsForTier, DEFAULT_TIER } from "../subscription/limits";
import type { SubscriptionTier } from "../subscription/subscription.types";

export function resolveAiOveragePriceId(): string | null {
  const id = process.env[STRIPE_AI_OVERAGE_ENV_KEY]?.trim();
  return id || null;
}

/**
 * Sum of paid overage packs for the tenant's current subscription period.
 * Pass `periodStart` when the caller already knows the period (e.g. Stripe
 * webhook) so we do not read a stale billing_customers.current_period_start.
 */
export async function sumAiOverageCredits(
  supabase: SupabaseClient,
  tenantId: string,
  periodStart?: string | null
): Promise<number> {
  let start = periodStart;
  if (start === undefined) {
    const { data: billing, error: billingError } = await supabase
      .from("billing_customers")
      .select("current_period_start")
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (billingError) throw new Error("AI overage lookup unavailable");
    start = billing?.current_period_start ?? null;
  }

  let query = supabase
    .from("billing_ai_overage_credits")
    .select("photos")
    .eq("tenant_id", tenantId);
  if (start) {
    query = query.gte("created_at", start);
  }
  const { data, error } = await query;
  if (error) throw new Error("AI overage lookup unavailable");
  return (data ?? []).reduce((n, row) => n + (Number(row.photos) || 0), 0);
}

function normalizeTier(raw: string | null | undefined): SubscriptionTier {
  const t = (raw ?? DEFAULT_TIER).toUpperCase();
  if (t === "PRO" || t === "ENTERPRISE" || t === "FREE") return t;
  return DEFAULT_TIER;
}

export type SyncAiBudgetOptions = {
  /** ISO period start from the Stripe event (preferred over DB read). */
  periodStart?: string | null;
  /** Authoritative tier from the same reconciliation (avoids stale reads). */
  tier?: string | null;
};

/**
 * Effective USD budget for checkQuota: tier default + purchased pack top-ups.
 * Updates ai_budget_usd only — never rewrites entitlements.tier (pack webhooks
 * must not race-restore a paid tier after cancel).
 */
export async function syncAiBudgetFromOveragePacks(
  supabase: SupabaseClient,
  tenantId: string,
  options?: SyncAiBudgetOptions
): Promise<number> {
  let tierSource: string | null | undefined = options?.tier;
  if (tierSource == null || tierSource === "") {
    const { data: entitlements, error: readError } = await supabase
      .from("entitlements")
      .select("tier")
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (readError) throw new Error("AI overage budget lookup failed");
    tierSource = entitlements?.tier;
  }
  const tier: SubscriptionTier = normalizeTier(tierSource);

  const tierBase = getLimitsForTier(tier).monthly_ai_budget_usd;
  const photos = await sumAiOverageCredits(supabase, tenantId, options?.periodStart);
  const packTopUp =
    (photos / AI_OVERAGE_100.photos) * AI_OVERAGE_100.budgetUsd;
  const nextBudget = tierBase + packTopUp;

  const writeBudget = async (budget: number) => {
    const { data: updated, error: budgetError } = await supabase
      .from("entitlements")
      .update({
        ai_budget_usd: budget,
        updated_at: new Date().toISOString(),
      })
      .eq("tenant_id", tenantId)
      .select("tenant_id");
    if (budgetError || !updated?.length) {
      throw new Error("AI overage budget persistence failed");
    }
  };

  await writeBudget(nextBudget);

  // Concurrent subscription + pack webhooks can interleave read/write. One
  // immediate re-sum closes the common lost-update window without a DB RPC.
  const photosAgain = await sumAiOverageCredits(
    supabase,
    tenantId,
    options?.periodStart
  );
  if (photosAgain !== photos) {
    const reconciled =
      tierBase + (photosAgain / AI_OVERAGE_100.photos) * AI_OVERAGE_100.budgetUsd;
    await writeBudget(reconciled);
    return reconciled;
  }
  return nextBudget;
}

/** Persist a purchased overage pack. Idempotent on Stripe checkout session id. */
export async function creditAiOveragePack(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    checkoutSessionId: string;
    photos?: number;
    stripePriceId?: string | null;
  }
): Promise<{ credited: boolean }> {
  const photos = input.photos ?? AI_OVERAGE_100.photos;
  const { error } = await supabase.from("billing_ai_overage_credits").insert({
    tenant_id: input.tenantId,
    checkout_session_id: input.checkoutSessionId,
    photos,
    stripe_price_id: input.stripePriceId ?? null,
  });
  let credited = true;
  if (error) {
    if (error.code === "23505") {
      // Duplicate delivery: still finish interrupted budget sync / slot release.
      credited = false;
    } else {
      throw new Error("AI overage persistence failed");
    }
  }

  await syncAiBudgetFromOveragePacks(supabase, input.tenantId);

  // Free only this completed payment slot — do not wipe a newer in-flight checkout.
  const { error: releaseError } = await supabase
    .from("billing_checkout_requests")
    .delete()
    .eq("tenant_id", input.tenantId)
    .eq("session_id", input.checkoutSessionId);
  if (releaseError) throw new Error("AI overage checkout release failed");

  return { credited };
}

/**
 * One-time Checkout for the AI overage SKU.
 * Requires an active paid subscription on the workspace.
 */
export async function createAiOverageCheckoutSession(
  supabase: SupabaseClient,
  options: {
    tenantId: string;
    successUrl: string;
    cancelUrl: string;
    customerEmail?: string;
    payerUserId: string;
  }
): Promise<{ url?: string; error: string }> {
  const stripe = getStripeClient();
  if (!stripe) return { error: "Billing not configured" };
  const priceId = resolveAiOveragePriceId();
  if (!priceId) return { error: "AI overage price is not configured" };

  const existing = await getBillingCustomer(supabase, options.tenantId);
  if (!existing?.stripe_customer_id || !existing.stripe_subscription_id) {
    return { error: "Choose a paid plan first" };
  }
  if (!["active", "trialing"].includes(existing.status ?? "")) {
    return { error: "Subscription must be active to buy AI packs" };
  }

  const metadata = {
    tenant_id: options.tenantId,
    sku: AI_OVERAGE_100.code,
    payer_user_id: options.payerUserId,
  };
  const sessionParams: import("stripe").Stripe.Checkout.SessionCreateParams = {
    mode: "payment",
    success_url: options.successUrl,
    cancel_url: options.cancelUrl,
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: options.tenantId,
    metadata,
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
    customer: existing.stripe_customer_id,
    customer_update: { address: "auto", name: "auto" },
  };
  if (process.env.STRIPE_AUTOMATIC_TAX === "1") {
    sessionParams.automatic_tax = { enabled: true };
  }
  if (options.customerEmail) {
    // Customer already exists; email is informational only for audit.
    void options.customerEmail;
  }

  const session = await checkoutRequest(supabase, stripe, options.tenantId, sessionParams);
  const url = session.url ?? undefined;
  return { url, error: url ? "" : "No checkout URL" };
}

export function isAiOverageCheckoutSession(session: {
  mode?: string | null;
  metadata?: Record<string, string> | null;
  line_items?: { data?: Array<{ price?: { id?: string | null } | string | null }> };
}): boolean {
  if (session.mode !== "payment") return false;
  if (session.metadata?.sku === AI_OVERAGE_100.code) return true;
  const priceId =
    typeof session.line_items?.data?.[0]?.price === "string"
      ? session.line_items.data[0].price
      : session.line_items?.data?.[0]?.price?.id;
  return resolveStripePriceMapping({ priceId }).kind === "ai_overage";
}
