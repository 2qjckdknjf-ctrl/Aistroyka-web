import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getTenantContextFromRequest, authorize } from "@/lib/tenant";
import { BillingChangeError, loadManagedSubscription, manageSubscription, occupiedSeats, subscriptionSelection } from "@/lib/platform/billing/subscription-management";
import { EXTRA_SEAT } from "@/lib/platform/billing/commercial-packages";
import { sumAiOverageCredits } from "@/lib/platform/billing/ai-overage";

import { getBillingChange, retireStaleBillingChange } from "@/lib/platform/billing/billing-change-store";

export const dynamic = "force-dynamic";
async function handle(request: Request, write: boolean) {
  if (write && request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  const ctx = await getTenantContextFromRequest(request);
  if (!ctx.userId || !ctx.tenantId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!authorize(ctx, "billing:admin")) return NextResponse.json({ error: "owner_required" }, { status: 403 });
  const db = getAdminClient();
  if (!db) return NextResponse.json({ error: "billing_unavailable" }, { status: 503 });
  try {
    if (write) {
      const body = await request.json();
      if (typeof body.plan !== "string" || typeof body.extraSeats !== "number" || (body.confirm !== undefined && typeof body.confirm !== "boolean")) throw new BillingChangeError("invalid_selection", 400);
      return NextResponse.json(await manageSubscription(db, ctx.tenantId, body));
    }
    const current = await loadManagedSubscription(db, ctx.tenantId);
    if (!current) return NextResponse.json({ subscription: null });
    const { sub } = current;
    await retireStaleBillingChange(db, ctx.tenantId, sub.current_period_end);
    const operation = await getBillingChange(db, ctx.tenantId);
    const original = operation ? JSON.parse(operation.revision) : null;
    const retryChange = operation ? { plan: original[3], extraSeats: original[4], revision: operation.revision } : null;
    const overagePhotos = await sumAiOverageCredits(db, ctx.tenantId);
    const used = await occupiedSeats(db, ctx.tenantId);
    const changePending = Boolean(operation || sub.schedule || sub.pending_update || sub.cancel_at_period_end);
    try {
      const selected = subscriptionSelection(sub);
      const includedAi =
        (typeof selected.plan.aiPhotosMonthly === "number" ? selected.plan.aiPhotosMonthly : 0) +
        selected.extraSeats * EXTRA_SEAT.aiPhotosPerUnit;
      return NextResponse.json({
        subscription: {
          plan: selected.plan.id,
          extraSeats: selected.extraSeats,
          seats: selected.seats,
          used,
          status: sub.status,
          cycle: selected.cycle,
          periodEnd: sub.current_period_end,
          retryChange,
          changePending,
          selfServe: true,
          aiIncluded: includedAi,
          aiOverage: overagePhotos,
          aiTotal: includedAi + overagePhotos,
        },
      });
    } catch (error) {
      // Enterprise / custom seats: still return status so the cabinet can open the portal.
      if (error instanceof BillingChangeError && error.code === "unsupported_subscription") {
        return NextResponse.json({
          subscription: {
            plan: "business",
            extraSeats: 0,
            seats: used,
            used,
            status: sub.status,
            cycle: "monthly",
            periodEnd: sub.current_period_end,
            retryChange: null,
            changePending,
            selfServe: false,
            aiIncluded: 0,
            aiOverage: overagePhotos,
            aiTotal: overagePhotos,
          },
        });
      }
      throw error;
    }
  } catch (error) {
    if (error instanceof BillingChangeError) return NextResponse.json({ error: error.code }, { status: error.status });
    return NextResponse.json({ error: "billing_unavailable" }, { status: 503 });
  }
}
export const GET = (request: Request) => handle(request, false);
export const POST = (request: Request) => handle(request, true);
