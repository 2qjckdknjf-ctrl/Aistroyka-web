/**
 * Stripe webhook handler. Verify signature when STRIPE_WEBHOOK_SECRET is set.
 * Updates billing_customers and entitlements on subscription events.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { countOccupiedSeats, getBillingCustomer } from "./billing.service";
import { getStripeClient } from "./stripe.client";
import { upsertEntitlements } from "./entitlements.service";
import { AI_OVERAGE_100, COMMERCIAL_PACKAGES } from "./commercial-packages";
import {
  creditAiOveragePack,
  isAiOverageCheckoutSession,
  syncAiBudgetFromOveragePacks,
} from "./ai-overage";
import { resolveStripePriceMapping } from "./stripe-plan-mapping";

function getWebhookSecret(): string | null {
  return process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? null;
}

export function isWebhookConfigured(): boolean {
  return getStripeClient() !== null && getWebhookSecret() !== null;
}

/** Verify and parse Stripe event. Returns event or null on invalid. */
export async function verifyWebhookEvent(payload: string | Buffer, signature: string | null): Promise<import("stripe").Stripe.Event | null> {
  const stripe = getStripeClient();
  const secret = getWebhookSecret();
  if (!stripe || !secret || !signature) return null;
  try {
    return await stripe.webhooks.constructEventAsync(
      typeof payload === "string" ? payload : (payload as Buffer).toString("utf8"),
      signature,
      secret
    ) as import("stripe").Stripe.Event;
  } catch {
    return null;
  }
}

type SubscriptionPriceItem = {
  price?: {
    id?: string;
    metadata?: { plan_code?: string };
    product?: string | { id?: string; metadata?: { plan_code?: string } };
  };
};

/**
 * Resolve legacy entitlements tier from the first mapped plan price on the subscription.
 * Never returns FREE for a paid/mapped price. Unmapped → null (skip entitlements write).
 */
export function resolveTierFromSubscriptionItems(
  items: Array<SubscriptionPriceItem> | undefined
): string | null {
  if (!items?.length) return null;
  for (const item of items) {
    const price = item.price;
    const productMeta =
      price?.product && typeof price.product === "object"
        ? price.product.metadata?.plan_code
        : null;
    const mapped = resolveStripePriceMapping({
      priceId: price?.id,
      priceMetadataPlanCode: price?.metadata?.plan_code,
      productMetadataPlanCode: productMeta,
    });
    if (mapped.kind === "plan") return mapped.legacyTier;
    // Skip add-on line items; keep looking for base plan.
    if (mapped.kind === "extra_seat" || mapped.kind === "ai_overage") continue;
  }
  return null;
}

/** Refresh from Stripe so out-of-order notifications cannot restore stale access. */
export async function handleSubscriptionUpdated(
  supabase: SupabaseClient,
  eventSubscription: { id: string }
): Promise<void> {
  const stripe = getStripeClient();
  if (!stripe) throw new Error("Stripe unavailable");
  const subscription = await stripe.subscriptions.retrieve(eventSubscription.id);
  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  const linkedTenant = await resolveTenantByStripeCustomer(supabase, customerId);
  const metadataTenant = subscription.metadata?.tenant_id;
  if (linkedTenant && metadataTenant && linkedTenant !== metadataTenant) {
    throw new Error("Subscription tenant mismatch");
  }
  const tenantId = linkedTenant ?? metadataTenant;
  // Checkout can arrive after the first subscription event. Request a retry, never silently acknowledge it.
  if (!tenantId) throw new Error("Subscription tenant not linked yet");
  const previous = await getBillingCustomer(supabase, tenantId);
  if (previous?.stripe_subscription_id && previous.stripe_subscription_id !== subscription.id) {
    // A replay for an old canceled subscription must not revoke its replacement.
    const linked = await stripe.subscriptions.retrieve(previous.stripe_subscription_id);
    if (subscription.status === "canceled" || subscription.status === "incomplete_expired" || linked.created > subscription.created) return;
    if (["active", "trialing", "past_due", "unpaid", "incomplete"].includes(linked.status)) throw new Error("Conflicting subscriptions require reconciliation");
  }
  const items = subscription.items.data;
  const tier = resolveTierFromSubscriptionItems(items);
  const active = subscription.status === "active" || subscription.status === "trialing";
  if (active && !tier) throw new Error("Unknown subscription price");
  const baseItem = items.find(item => resolveStripePriceMapping({
    priceId: item.price.id, priceMetadataPlanCode: item.price.metadata?.plan_code,
  }).kind === "plan");
  const mapping = baseItem ? resolveStripePriceMapping({ priceId: baseItem.price.id, priceMetadataPlanCode: baseItem.price.metadata?.plan_code }) : null;
  const plan = mapping?.kind === "plan" ? COMMERCIAL_PACKAGES.find(p => p.planCode === mapping.planCode) : null;
  const extras = items.filter(i => resolveStripePriceMapping({ priceId: i.price.id }).kind === "extra_seat").reduce((n, i) => n + (i.quantity ?? 0), 0);
  let seatLimit = active && typeof plan?.seatsIncluded === "number" ? plan.seatsIncluded + extras : active ? null : 0;
  if (active && subscription.schedule && seatLimit !== null) {
    const schedule = await stripe.subscriptionSchedules.retrieve(typeof subscription.schedule === "string" ? subscription.schedule : subscription.schedule.id);
    for (const phase of schedule.phases.filter(p => p.start_date >= subscription.current_period_end)) {
      let futureSeats = 0;
      for (const item of phase.items) {
        const mapped = resolveStripePriceMapping({ priceId: typeof item.price === "string" ? item.price : item.price.id });
        if (mapped.kind === "plan") {
          const future = COMMERCIAL_PACKAGES.find(p => p.planCode === mapped.planCode);
          if (typeof future?.seatsIncluded === "number") futureSeats += future.seatsIncluded;
        } else if (mapped.kind === "extra_seat") futureSeats += item.quantity ?? 0;
      }
      if (futureSeats > 0) seatLimit = Math.min(seatLimit, futureSeats);
    }
  }
  if (active && seatLimit != null) {
    const occupied = await countOccupiedSeats(supabase, tenantId);
    if (occupied > seatLimit) throw new Error("billing_seat_limit");
  }
  // Entitlements before paid billing_customers so a seat rejection cannot leave
  // active billing without a stored capacity.
  // Active Enterprise / custom prices have no catalog seat mapping — omit
  // max_workers so negotiated capacity is not wiped to null.
  const nextTier = active ? tier! : "FREE";
  const entitlementPatch: {
    tenant_id: string;
    tier: string;
    max_workers?: number | null;
  } = {
    tenant_id: tenantId,
    tier: nextTier,
  };
  if (seatLimit !== null) entitlementPatch.max_workers = seatLimit;
  const result = await upsertEntitlements(supabase, entitlementPatch);
  if (result.error) throw new Error("Entitlements persistence failed");
  // Rebase AI budget using the incoming Stripe period + authoritative tier before
  // billing_customers advances (otherwise sumAiOverageCredits reads the old period).
  const periodStart = subscription.current_period_start
    ? new Date(subscription.current_period_start * 1000).toISOString()
    : null;
  await syncAiBudgetFromOveragePacks(supabase, tenantId, {
    periodStart,
    tier: nextTier,
  });
  const { error } = await supabase.from("billing_customers").upsert({
    tenant_id: tenantId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    plan: baseItem?.price.id ?? null,
    status: subscription.status,
    current_period_start: periodStart,
    current_period_end: subscription.current_period_end
      ? new Date(subscription.current_period_end * 1000).toISOString() : null,
  }, { onConflict: "tenant_id" });
  if (error) throw new Error("Billing persistence failed");
}

async function resolveTenantByStripeCustomer(supabase: SupabaseClient, stripeCustomerId: string): Promise<string | null> {
  const { data, error } = await supabase.from("billing_customers").select("tenant_id")
    .eq("stripe_customer_id", stripeCustomerId).maybeSingle();
  if (error) throw new Error("Billing lookup failed");
  return data?.tenant_id ?? null;
}

/** Link Checkout first, then reconcile the current subscription in the same retriable delivery. */
export async function handleCheckoutCompleted(
  supabase: SupabaseClient,
  eventSession: { id: string }
): Promise<void> {
  const stripe = getStripeClient();
  if (!stripe) throw new Error("Stripe unavailable");
  const session = await stripe.checkout.sessions.retrieve(eventSession.id, {
    expand: ["line_items.data.price"],
  });
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return;

  if (session.mode === "payment" && isAiOverageCheckoutSession(session)) {
    const tenantId = session.client_reference_id ?? session.metadata?.tenant_id ?? null;
    const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
    if (!tenantId || !customerId) throw new Error("Checkout missing billing linkage");
    const linkedTenant = await resolveTenantByStripeCustomer(supabase, customerId);
    if (linkedTenant && linkedTenant !== tenantId) throw new Error("Checkout tenant mismatch");
    const priceId =
      typeof session.line_items?.data?.[0]?.price === "string"
        ? session.line_items.data[0].price
        : session.line_items?.data?.[0]?.price?.id;
    await creditAiOveragePack(supabase, {
      tenantId,
      checkoutSessionId: session.id,
      photos: AI_OVERAGE_100.photos,
      stripePriceId: priceId ?? null,
    });
    return;
  }

  if (session.mode !== "subscription") return;
  const tenantId = session.client_reference_id;
  const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
  const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
  if (!tenantId || !customerId || !subscriptionId) throw new Error("Checkout missing billing linkage");
  const linkedTenant = await resolveTenantByStripeCustomer(supabase, customerId);
  if (linkedTenant && linkedTenant !== tenantId) throw new Error("Checkout tenant mismatch");
  const { error } = await supabase.from("billing_customers").upsert({
    tenant_id: tenantId, stripe_customer_id: customerId,
  }, { onConflict: "tenant_id" });
  if (error) throw new Error("Checkout persistence failed");
  await handleSubscriptionUpdated(supabase, { id: subscriptionId });
  // Release only this completed Checkout session — do not wipe a newer in-flight slot.
  const { error: releaseError } = await supabase
    .from("billing_checkout_requests")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("session_id", eventSession.id);
  if (releaseError) throw new Error("Checkout slot release failed");
}
