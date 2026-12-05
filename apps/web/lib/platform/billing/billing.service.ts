import type { SupabaseClient } from "@supabase/supabase-js";
import { getStripeClient } from "./stripe.client";
import { checkoutRequest } from "./checkout-request";
import type { BillingCustomerRow } from "./billing.types";
import { COMMERCIAL_PACKAGES } from "./commercial-packages";
import { resolveStripePriceMapping } from "./stripe-plan-mapping";

/** Get billing customer by tenant. */
export async function getBillingCustomer(
  supabase: SupabaseClient,
  tenantId: string
): Promise<BillingCustomerRow | null> {
  const { data, error } = await supabase
    .from("billing_customers")
    .select("*")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) throw new Error("Billing lookup unavailable");
  if (!data) return null;
  return data as BillingCustomerRow;
}

/** Occupied seats: unique tenant owner + members (same rule as seat trigger). */
export async function countOccupiedSeats(
  supabase: SupabaseClient,
  tenantId: string
): Promise<number> {
  const [members, tenant] = await Promise.all([
    supabase.from("tenant_members").select("user_id").eq("tenant_id", tenantId),
    supabase.from("tenants").select("user_id").eq("id", tenantId).maybeSingle(),
  ]);
  if (members.error || tenant.error) throw new Error("Billing lookup unavailable");
  const users = new Set((members.data ?? []).map((m) => m.user_id));
  if (tenant.data?.user_id) users.add(tenant.data.user_id);
  return users.size;
}

function seatsIncludedForCheckout(priceId: string, metadata?: Record<string, string>): number | null {
  const mapped = resolveStripePriceMapping({
    priceId,
    priceMetadataPlanCode: metadata?.plan_code,
  });
  if (mapped.kind !== "plan") return null;
  const plan = COMMERCIAL_PACKAGES.find((p) => p.planCode === mapped.planCode);
  return typeof plan?.seatsIncluded === "number" ? plan.seatsIncluded : null;
}

/** Create Stripe checkout session (subscription). Returns url or error. Requires Stripe configured. */
export async function createCheckoutSession(
  supabase: SupabaseClient,
  options: {
    tenantId: string;
    successUrl: string;
    cancelUrl: string;
    priceId?: string;
    customerEmail?: string;
    metadata?: Record<string, string>;
  }
): Promise<{ url?: string; error: string }> {
  const stripe = getStripeClient();
  if (!stripe) return { error: "Billing not configured" };
  const priceId = options.priceId ?? process.env.STRIPE_PRICE_ID?.trim();
  if (!priceId) return { error: "STRIPE_PRICE_ID not set" };
  const existing = await getBillingCustomer(supabase, options.tenantId);
  if (existing?.stripe_subscription_id && ["active", "trialing", "past_due", "unpaid", "incomplete"].includes(existing.status ?? "")) {
    return { error: "Manage the existing subscription in billing" };
  }
  const seatsIncluded = seatsIncludedForCheckout(priceId, options.metadata);
  if (seatsIncluded != null) {
    const occupied = await countOccupiedSeats(supabase, options.tenantId);
    if (occupied > seatsIncluded) {
      return {
        error: `Workspace has ${occupied} members; selected plan includes ${seatsIncluded} seats. Remove members or choose a larger plan.`,
      };
    }
  }
  // Check Stripe as well as local webhook state before issuing another checkout.
  let customerId = existing?.stripe_customer_id;
  if (!customerId) {
    const customer = await stripe.customers.create({ metadata: { tenant_id: options.tenantId }, ...(options.customerEmail ? { email: options.customerEmail } : {}) }, { idempotencyKey: `billing-customer-${options.tenantId}` });
    const saved = await supabase.from("billing_customers").upsert({ tenant_id: options.tenantId, stripe_customer_id: customer.id }, { onConflict: "tenant_id" });
    if (saved.error) throw new Error("Billing storage unavailable");
    customerId = customer.id;
  }
  for await (const subscription of stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 })) {
    if (!["canceled", "incomplete_expired"].includes(subscription.status)) return { error: "Manage the existing subscription in billing" };
  }
  const metadata = { tenant_id: options.tenantId, ...(options.metadata ?? {}) };
  const sessionParams: import("stripe").Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    success_url: options.successUrl,
    cancel_url: options.cancelUrl,
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: options.tenantId,
    metadata,
    subscription_data: { metadata },
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
  };
  if (process.env.STRIPE_AUTOMATIC_TAX === "1") {
    sessionParams.automatic_tax = { enabled: true };
  }
  sessionParams.customer = customerId;
  sessionParams.customer_update = { address: "auto", name: "auto" };
  const session = await checkoutRequest(supabase, stripe, options.tenantId, sessionParams);
  const url = session.url ?? undefined;
  return { url, error: url ? "" : "No checkout URL" };
}

/** Create Stripe billing portal session. Returns url or error. */
export async function createPortalSession(
  supabase: SupabaseClient,
  options: { tenantId: string; returnUrl: string }
): Promise<{ url?: string; error: string }> {
  const stripe = getStripeClient();
  if (!stripe) return { error: "Billing not configured" };
  const existing = await getBillingCustomer(supabase, options.tenantId);
  if (!existing?.stripe_customer_id) return { error: "No billing customer" };
  const session = await stripe.billingPortal.sessions.create({
    customer: existing.stripe_customer_id,
    return_url: options.returnUrl,
  });
  return { url: session.url ?? undefined, error: session.url ? "" : "No portal URL" };
}
