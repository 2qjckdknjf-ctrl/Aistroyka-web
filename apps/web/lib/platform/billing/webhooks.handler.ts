/**
 * Stripe webhook handler. Verify signature when STRIPE_WEBHOOK_SECRET is set.
 * Updates billing_customers and entitlements on subscription events.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { getStripeClient } from "./stripe.client";
import { upsertEntitlements } from "./entitlements.service";
import { resolveStripePriceMapping } from "./stripe-plan-mapping";

function getWebhookSecret(): string | null {
  return process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? null;
}

export function isWebhookConfigured(): boolean {
  return getStripeClient() !== null && getWebhookSecret() !== null;
}

/** Verify and parse Stripe event. Returns event or null on invalid. */
export function verifyWebhookEvent(payload: string | Buffer, signature: string | null): import("stripe").Stripe.Event | null {
  const stripe = getStripeClient();
  const secret = getWebhookSecret();
  if (!stripe || !secret || !signature) return null;
  try {
    return stripe.webhooks.constructEvent(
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
    product?: string | { metadata?: { plan_code?: string } };
  };
};

/**
 * Statuses the dashboard gate treats as a live subscription.
 * A paid entitlements tier grants cabinet access on its own, so it must
 * not be stored for canceled, incomplete, or other non-access statuses.
 */
const ACCESS_GRANTING_SUBSCRIPTION_STATUSES = new Set(["active", "trialing"]);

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

/**
 * Persist a paid tier only while the subscription grants access.
 * Canceled and incomplete (and any other non-access status) downgrade to FREE
 * so the cabinet gate follows billing status. Unmapped prices return null.
 */
export function entitlementsTierForSubscriptionStatus(
  status: string,
  mappedTier: string | null
): string | null {
  if (!mappedTier) return null;
  return ACCESS_GRANTING_SUBSCRIPTION_STATUSES.has(status.trim().toLowerCase())
    ? mappedTier
    : "FREE";
}

/** Apply subscription updated: sync billing_customers and entitlements. */
export async function handleSubscriptionUpdated(
  supabase: SupabaseClient,
  subscription: {
    id: string;
    customer: string;
    status: string;
    items?: { data?: Array<SubscriptionPriceItem> };
    current_period_start?: number;
    current_period_end?: number;
  }
): Promise<void> {
  const tenantId = await resolveTenantByStripeCustomer(supabase, subscription.customer as string);
  if (!tenantId) return;
  const planId = subscription.items?.data?.[0]?.price?.id ?? "";
  const tier = entitlementsTierForSubscriptionStatus(
    subscription.status,
    resolveTierFromSubscriptionItems(subscription.items?.data)
  );
  await supabase.from("billing_customers").upsert(
    {
      tenant_id: tenantId,
      stripe_subscription_id: subscription.id,
      plan: planId || null,
      status: subscription.status,
      current_period_start: subscription.current_period_start
        ? new Date(subscription.current_period_start * 1000).toISOString()
        : null,
      current_period_end: subscription.current_period_end
        ? new Date(subscription.current_period_end * 1000).toISOString()
        : null,
    },
    { onConflict: "tenant_id" }
  );
  // Fail closed on mapping: never write FREE for an unmapped paid price.
  // Non-access statuses (canceled, incomplete, …) still write FREE for a mapped price.
  if (tier) {
    await upsertEntitlements(supabase, { tenant_id: tenantId, tier });
  }
}

async function resolveTenantByStripeCustomer(supabase: SupabaseClient, stripeCustomerId: string): Promise<string | null> {
  const { data } = await supabase
    .from("billing_customers")
    .select("tenant_id")
    .eq("stripe_customer_id", stripeCustomerId)
    .maybeSingle();
  return (data as { tenant_id: string } | null)?.tenant_id ?? null;
}

/** Handle checkout.session.completed: link tenant to Stripe customer. */
export async function handleCheckoutCompleted(
  supabase: SupabaseClient,
  session: { id: string; customer: string | null; client_reference_id: string | null }
): Promise<void> {
  const tenantId = session.client_reference_id ?? null;
  const customerId = session.customer as string | null;
  if (!tenantId || !customerId) return;
  await supabase.from("billing_customers").upsert(
    {
      tenant_id: tenantId,
      stripe_customer_id: customerId,
    },
    { onConflict: "tenant_id" }
  );
}
