/**
 * GET /api/v1/portal/projects/:id/change-orders/:changeOrderId
 * T14: portal-only public commercial projection + finance safety guard (not a re-export of manager GET).
 */

import { NextResponse } from "next/server";
import { createClientFromRequest } from "@/lib/supabase/server";
import {
  getTenantContextFromRequest,
  requireTenant,
  TenantRequiredError,
  TenantForbiddenError,
} from "@/lib/tenant";
import { getChangeOrderDetailForPortal } from "@/lib/domain/change-orders/change-orders.service";
import { assertCustomerProjectionAllowed } from "@/lib/security/customer-finance-guard";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; changeOrderId: string }> }
) {
  const { id: projectId, changeOrderId } = await context.params;
  if (!projectId || !changeOrderId) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  let ctx: Awaited<ReturnType<typeof getTenantContextFromRequest>>;
  try {
    ctx = await getTenantContextFromRequest(request);
  } catch (e) {
    if (e instanceof TenantForbiddenError) return NextResponse.json({ error: e.message }, { status: 403 });
    throw e;
  }
  try {
    requireTenant(ctx);
  } catch (e) {
    if (e instanceof TenantRequiredError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const supabase = await createClientFromRequest(request);
  const { data, error } = await getChangeOrderDetailForPortal(supabase, ctx, projectId, changeOrderId);
  if (error === "Insufficient rights") return NextResponse.json({ error }, { status: 403 });
  if (!data) return NextResponse.json({ error: error || "Not found" }, { status: 404 });

  const payload = { data, audience: "stakeholder" as const };
  const safety = assertCustomerProjectionAllowed(payload, {
    principalId: ctx.userId,
    tenantId: ctx.tenantId,
    authorized: true,
  });
  if (!safety.ok) {
    console.error(
      `Blocked customer-finance leak in /api/v1/portal/projects/${projectId}/change-orders/${changeOrderId}: ${safety.path ?? safety.key}`
    );
    return NextResponse.json({ error: "Portal payload failed finance safety guard" }, { status: 500 });
  }
  return NextResponse.json(payload);
}
