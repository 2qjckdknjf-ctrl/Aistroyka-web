import {
  getBillingChange,
  claimBillingChange,
  recordSchedule,
  finishBillingChange,
  retireStaleBillingChange,
} from "./billing-change-store";
import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getStripeClient } from "./stripe.client";
import { getBillingCustomer } from "./billing.service";
import { type BillingCyclePublic, COMMERCIAL_PACKAGES, stripePriceEnvKey, stripeExtraSeatEnvKey } from "./commercial-packages";
import { resolveStripePriceMapping } from "./stripe-plan-mapping";

export class BillingChangeError extends Error {
  constructor(public code: string, public status = 409) { super(code); }
}
export function subscriptionSelection(subscription: Stripe.Subscription) {
  const items = subscription.items.data;
  const bases = items.filter(i => resolveStripePriceMapping({ priceId: i.price.id, priceMetadataPlanCode: i.price.metadata?.plan_code }).kind === "plan");
  const extras = items.filter(i => resolveStripePriceMapping({ priceId: i.price.id }).kind === "extra_seat");
  if (bases.length !== 1 || extras.length > 1 || bases.length + extras.length !== items.length || bases[0].quantity !== 1) throw new BillingChangeError("unsupported_subscription");
  const base = bases[0];
  const mapping = resolveStripePriceMapping({ priceId: base.price.id, priceMetadataPlanCode: base.price.metadata?.plan_code });
  const plan = mapping.kind === "plan" ? COMMERCIAL_PACKAGES.find(p => p.planCode === mapping.planCode) : null;
  if (!plan || !plan.selfServe || typeof plan.seatsIncluded !== "number") throw new BillingChangeError("unsupported_subscription");
  const cycle: BillingCyclePublic | null = base.price.recurring?.interval === "month" ? "monthly" : base.price.recurring?.interval === "year" ? "annual" : null;
  if (!cycle || base.price.recurring?.interval_count !== 1) throw new BillingChangeError("unsupported_subscription");
  const extraSeats = extras[0]?.quantity ?? 0;
  return { base, extra: extras[0], plan, cycle, extraSeats, seats: plan.seatsIncluded + extraSeats };
}
export async function occupiedSeats(db: SupabaseClient, tenantId: string): Promise<number> {
  const [members, tenant] = await Promise.all([
    db.from("tenant_members").select("user_id").eq("tenant_id", tenantId),
    db.from("tenants").select("user_id").eq("id", tenantId).single(),
  ]);
  if (members.error || tenant.error) throw new BillingChangeError("billing_unavailable", 503);
  const users = new Set((members.data ?? []).map(m => m.user_id));
  if (tenant.data?.user_id) users.add(tenant.data.user_id);
  return users.size;
}
export async function loadManagedSubscription(db: SupabaseClient, tenantId: string) {
  const stripe = getStripeClient();
  if (!stripe) throw new BillingChangeError("billing_unavailable", 503);
  const billing = await getBillingCustomer(db, tenantId);
  if (!billing?.stripe_subscription_id || !billing.stripe_customer_id) return null;
  const sub = await stripe.subscriptions.retrieve(billing.stripe_subscription_id);
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  if (customer !== billing.stripe_customer_id || (sub.metadata.tenant_id && sub.metadata.tenant_id !== tenantId)) throw new BillingChangeError("billing_mismatch", 503);
  return { stripe, sub };
}
export async function manageSubscription(db: SupabaseClient, tenantId: string, input: { plan: string; extraSeats: number; confirm?: boolean; revision?: string }) {
  const current = await loadManagedSubscription(db, tenantId);
  if (!current) throw new BillingChangeError("no_subscription");
  const { stripe, sub } = current;
  // Period renewal invalidates durable claims bound to the previous period end.
  if (!input.confirm) await retireStaleBillingChange(db, tenantId, sub.current_period_end);
  const operation = input.confirm ? await getBillingChange(db, tenantId) : null;
  const resuming = Boolean(operation && operation.revision === input.revision);
  if (resuming) {
    const original = JSON.parse(operation!.revision);
    if (original[3] !== input.plan || original[4] !== input.extraSeats) throw new BillingChangeError("selection_expired");
    const applied = subscriptionSelection(sub);
    if (applied.plan.id === input.plan && applied.extraSeats === input.extraSeats && sub.status === "active") {
      await finishBillingChange(db, tenantId, operation!.revision);
      return { scheduled: false, pending: false, url: null };
    }
    if (sub.pending_update) {
      const invoiceId = typeof sub.latest_invoice === "string" ? sub.latest_invoice : sub.latest_invoice?.id;
      const invoice = invoiceId ? await stripe.invoices.retrieve(invoiceId) : null;
      await finishBillingChange(db, tenantId, operation!.revision);
      return { scheduled: false, pending: true, url: invoice?.hosted_invoice_url ?? null };
    }
  }
  if (sub.status !== "active" || sub.pending_update || (sub.schedule && !resuming) || sub.cancel_at_period_end) throw new BillingChangeError("subscription_change_pending");
  const selected = subscriptionSelection(sub);
  const plan = COMMERCIAL_PACKAGES.find(p => p.id === input.plan && p.selfServe);
  if (!plan || typeof plan.seatsIncluded !== "number" || !Number.isInteger(input.extraSeats) || input.extraSeats < 0 || input.extraSeats > 1000) throw new BillingChangeError("invalid_selection", 400);
  const used = await occupiedSeats(db, tenantId);
  const seats = plan.seatsIncluded + input.extraSeats;
  if (seats < used) throw new BillingChangeError("seats_in_use");
  const priceId = process.env[stripePriceEnvKey(plan.planCode, selected.cycle)];
  const seatPriceId = process.env[stripeExtraSeatEnvKey(selected.cycle)];
  if (!priceId || (input.extraSeats > 0 && !seatPriceId)) throw new BillingChangeError("billing_unavailable", 503);
  const price = await stripe.prices.retrieve(priceId);
  const seatPrice = input.extraSeats > 0 ? await stripe.prices.retrieve(seatPriceId!) : null;
  if (!price.active || price.currency !== "eur" || price.unit_amount == null || (seatPrice && (!seatPrice.active || seatPrice.unit_amount == null || seatPrice.currency !== price.currency))) throw new BillingChangeError("billing_unavailable", 503);
  const total = price.unit_amount + (seatPrice?.unit_amount ?? 0) * input.extraSeats;
  const oldTotal = sub.items.data.reduce((sum, i) => sum + (i.price.unit_amount ?? 0) * (i.quantity ?? 1), 0);
  const scheduled = seats < selected.seats || total < oldTotal;
  const revision = JSON.stringify([sub.id, sub.current_period_end, sub.items.data.map(i => [i.id, i.price.id, i.quantity]), input.plan, input.extraSeats]);
  if (selected.base.price.id === priceId && selected.extraSeats === input.extraSeats) throw new BillingChangeError("unchanged");
  const items: Stripe.SubscriptionUpdateParams.Item[] = [{ id: selected.base.id, price: priceId, quantity: 1 }];
  if (selected.extra) items.push(input.extraSeats ? { id: selected.extra.id, price: seatPriceId, quantity: input.extraSeats } : { id: selected.extra.id, deleted: true });
  else if (input.extraSeats) items.push({ price: seatPriceId, quantity: input.extraSeats });
  if (!input.confirm) {
    const invoice = scheduled ? null : await stripe.invoices.retrieveUpcoming({ customer: typeof sub.customer === "string" ? sub.customer : sub.customer.id, subscription: sub.id, subscription_items: items, subscription_proration_behavior: "always_invoice" });
    return { revision, scheduled, effectiveAt: scheduled ? sub.current_period_end : null, seats, used, recurringNet: total, currency: price.currency, dueNow: invoice?.amount_due ?? 0, cycle: selected.cycle };
  }
  if (input.revision !== revision) throw new BillingChangeError("selection_expired");
  // Stable request keys make a network retry reuse the same mutation.
  // Include target plan/seats so a failed pending update cannot collide with a
  // different selection under the same Stripe idempotency key.
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(
      JSON.stringify([
        sub.id,
        sub.current_period_end,
        sub.items.data.map((i) => [i.id, i.price.id, i.quantity]),
        input.plan,
        input.extraSeats,
        revision,
      ])
    )
  );
  const key = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
  const claimed = await claimBillingChange(db, tenantId, revision, scheduled ? seats : null);
  if (scheduled) {
    // Reserve the smaller capacity before scheduling so concurrent invitations cannot consume it.
    const reserved = await db.from("entitlements").update({ max_workers: seats }).eq("tenant_id", tenantId).in("max_workers", [selected.seats, seats]).select("tenant_id").maybeSingle();
    if (reserved.error || !reserved.data) {
      // A fresh failed reservation made no Stripe mutation; allow a new selection.
      if (!resuming) await finishBillingChange(db, tenantId, revision);
      throw new BillingChangeError(reserved.error ? (reserved.error.message?.includes("billing_seat_limit") ? "seats_in_use" : "billing_unavailable") : "selection_expired");
    }
    // A previous attempt can time out after Stripe created the schedule. The durable claim
    // was made while no schedule existed, so resume that operation rather than create another.
    const existingId = claimed.schedule_id ?? (resuming && sub.schedule ? (typeof sub.schedule === "string" ? sub.schedule : sub.schedule.id) : null);
    const schedule = existingId
      ? await stripe.subscriptionSchedules.retrieve(existingId)
      : await stripe.subscriptionSchedules.create({ from_subscription: sub.id }, { idempotencyKey: `billing-schedule-${key}` });
    await recordSchedule(db, tenantId, revision, schedule.id);
    try {
    await stripe.subscriptionSchedules.update(schedule.id, {
      metadata: { aistroyka_change: key },
      end_behavior: "release", proration_behavior: "none",
      phases: [
        { start_date: sub.current_period_start, end_date: sub.current_period_end, items: sub.items.data.map(i => ({ price: i.price.id, quantity: i.quantity ?? 1 })), automatic_tax: { enabled: sub.automatic_tax.enabled } },
        { items: [{ price: priceId, quantity: 1 }, ...(input.extraSeats ? [{ price: seatPriceId!, quantity: input.extraSeats }] : [])], iterations: 1, proration_behavior: "none", automatic_tax: { enabled: sub.automatic_tax.enabled } },
      ],
    }, { idempotencyKey: `billing-phases-${key}` });
    } catch (error) {
      // Retain the durable claim and reservation. The same confirmation can safely retry.
      const persisted = await stripe.subscriptionSchedules.retrieve(schedule.id);
      if (persisted.metadata?.aistroyka_change !== key) throw error;
    }
    await finishBillingChange(db, tenantId, revision);
    return { scheduled: true, effectiveAt: sub.current_period_end };
  }
  const updated = await stripe.subscriptions.update(sub.id, { items, payment_behavior: "pending_if_incomplete", proration_behavior: "always_invoice", expand: ["latest_invoice"] }, { idempotencyKey: `billing-change-${key}` });
  await finishBillingChange(db, tenantId, revision);
  const invoice = typeof updated.latest_invoice === "object" ? updated.latest_invoice : null;
  return { scheduled: false, pending: Boolean(updated.pending_update), url: updated.pending_update ? invoice?.hosted_invoice_url : null };
}
