/**
 * POST /api/v1/billing/webhook — Stripe webhook (signature verified; server-only).
 * No auth; verified by Stripe-Signature.
 */

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient } from "@/lib/supabase/admin";
import { verifyWebhookEvent, handleSubscriptionUpdated, handleCheckoutCompleted, isWebhookConfigured } from "@/lib/platform/billing/webhooks.handler";
import { BILLING_503_BODY } from "@/lib/platform/billing/billing-responses";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const admin = getAdminClient();
  if (!admin || !isWebhookConfigured()) {
    return NextResponse.json(BILLING_503_BODY, { status: 503 });
  }
  const eventStore = admin as SupabaseClient;
  const raw = await request.text();
  const sig = request.headers.get("stripe-signature");
  const event = await verifyWebhookEvent(raw, sig);
  if (!event) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });

  const { data: existing, error: readError } = await eventStore.from("processed_stripe_events").select("event_id").eq("event_id", event.id).maybeSingle();
  if (readError) return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  if (existing) return NextResponse.json({ received: true });

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object as { id: string; customer: string | null; client_reference_id: string | null };
      await handleCheckoutCompleted(admin, session);
    } else if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.created" || event.type === "customer.subscription.deleted") {
      const sub = event.data.object as {
        id: string;
        customer: string;
        status: string;
        items?: { data?: Array<{ price?: { id?: string } }> };
        current_period_start?: number;
        current_period_end?: number;
      };
      await handleSubscriptionUpdated(admin, sub);
    }
  } catch {
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
  // Mark done only after all durable writes succeed. Retryable failures must stay retryable.
  const { error: completionError } = await eventStore.from("processed_stripe_events").insert({ event_id: event.id });
  if (completionError && completionError.code !== "23505") {
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
