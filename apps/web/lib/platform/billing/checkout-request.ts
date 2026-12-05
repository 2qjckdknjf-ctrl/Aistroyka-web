import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";

type CheckoutRequest = { tenant_id: string; request_id: string; params: Stripe.Checkout.SessionCreateParams; session_id: string | null };
async function read(db: SupabaseClient, tenantId: string): Promise<CheckoutRequest | null> {
  const r = await db.from("billing_checkout_requests").select("*").eq("tenant_id", tenantId).maybeSingle();
  if (r.error) throw new Error("Checkout storage unavailable");
  return r.data;
}

/** A durable single checkout per tenant. A network retry reuses the exact Stripe request. */
export async function checkoutRequest(db: SupabaseClient, stripe: Stripe, tenantId: string, params: Stripe.Checkout.SessionCreateParams) {
  let request = await read(db, tenantId);
  if (request && !request.session_id && request.params.expires_at && request.params.expires_at <= Math.floor(Date.now() / 1000)) {
    // Recover a lost create response before Stripe's 24-hour idempotency window ends.
    let recovered: Stripe.Checkout.Session | null = null;
    for await (const session of stripe.checkout.sessions.list({ customer: String(request.params.customer), limit: 100 })) {
      if (session.metadata?.checkout_request_id === request.request_id) { recovered = session; break; }
    }
    if (recovered) request.session_id = recovered.id;
    else {
      const removed = await db.from("billing_checkout_requests").delete().eq("tenant_id", tenantId).eq("request_id", request.request_id);
      if (removed.error) throw new Error("Checkout storage unavailable");
      request = null;
    }
  }
  if (request?.session_id) {
    const session = await stripe.checkout.sessions.retrieve(request.session_id);
    const samePrice = request.params.line_items?.[0]?.price === params.line_items?.[0]?.price;
    const sameMode = (request.params.mode ?? session.mode) === params.mode;
    if (session.status === "complete") {
      // Completed subscription/AI-pack checkouts must not permanently block the next purchase.
      // Same price+mode while Stripe is still reconciling stays retry-safe; anything else is released.
      if (samePrice && sameMode) {
        const mode = request.params.mode ?? session.mode;
        if (mode === "payment") {
          throw new Error("Payment is being synchronized; open billing");
        }
        const id = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
        if (!id) throw new Error("Payment is being synchronized; open billing");
        const subscription = await stripe.subscriptions.retrieve(id);
        if (!["canceled", "incomplete_expired"].includes(subscription.status)) {
          throw new Error("Payment is being synchronized; open billing");
        }
      }
      const released = await db.from("billing_checkout_requests").delete().eq("tenant_id", tenantId).eq("request_id", request.request_id);
      if (released.error) throw new Error("Checkout storage unavailable");
      request = null;
    } else {
      if (session.status === "open" && samePrice && sameMode) return session;
      // Expiration and payment race safely at Stripe: a completed session cannot be expired.
      if (session.status === "open") await stripe.checkout.sessions.expire(session.id);
      const removed = await db.from("billing_checkout_requests").delete().eq("tenant_id", tenantId).eq("request_id", request.request_id);
      if (removed.error) throw new Error("Checkout storage unavailable");
      request = null;
    }
  }
  if (!request) {
    const requestId = crypto.randomUUID();
    const persistedParams = { ...params, expires_at: Math.floor(Date.now() / 1000) + 23 * 3600, metadata: { ...params.metadata, checkout_request_id: requestId } };
    const r = await db.from("billing_checkout_requests").upsert({ tenant_id: tenantId, request_id: requestId, params: persistedParams }, { onConflict: "tenant_id", ignoreDuplicates: true });
    if (r.error) throw new Error("Checkout storage unavailable");
    request = await read(db, tenantId);
  }
  if (!request) throw new Error("Checkout storage unavailable");
  if (request.params.line_items?.[0]?.price !== params.line_items?.[0]?.price) throw new Error("Checkout selection changed; please retry");
  const session = request.session_id ? await stripe.checkout.sessions.retrieve(request.session_id)
    : await stripe.checkout.sessions.create(request.params, { idempotencyKey: `checkout-${request.request_id}` });
  const saved = await db.from("billing_checkout_requests").update({ session_id: session.id }).eq("tenant_id", tenantId).eq("request_id", request.request_id);
  if (saved.error) throw new Error("Checkout storage unavailable");
  return session;
}
