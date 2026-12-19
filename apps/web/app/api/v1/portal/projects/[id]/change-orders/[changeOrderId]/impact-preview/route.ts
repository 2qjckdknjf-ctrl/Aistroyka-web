/**
 * GET /api/v1/portal/projects/:id/change-orders/:changeOrderId/impact-preview
 * Customer-safe commercial impact preview. Internal cost never included.
 */

import { NextResponse } from "next/server";
import { createClientFromRequest } from "@/lib/supabase/server";
import {
  getTenantContextFromRequest,
  requireTenant,
  TenantRequiredError,
  TenantForbiddenError,
} from "@/lib/tenant";
import { getChangeImpactPreviewForPortal } from "@/lib/domain/change-impact/change-impact.service";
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
  const { data, error } = await getChangeImpactPreviewForPortal(supabase, ctx, projectId, changeOrderId, {
    expectedDigest: new URL(request.url).searchParams.get("expected_digest"),
  });
  if (error === "Insufficient rights") return NextResponse.json({ error }, { status: 403 });
  if (error === "Tenant required") return NextResponse.json({ error }, { status: 401 });
  if (error === "STALE_PREVIEW") return NextResponse.json({ error, code: "STALE_PREVIEW" }, { status: 409 });
  if (!data) return NextResponse.json({ error: error || "Not found" }, { status: 404 });

  const payload = { data, audience: "stakeholder" as const };
  const safety = assertCustomerProjectionAllowed(payload, {
    principalId: ctx.userId,
    tenantId: ctx.tenantId,
    authorized: true,
  });
  if (!safety.ok) {
    console.error(
      `Blocked customer-finance leak in portal change-order impact preview: ${safety.path ?? safety.key}`
    );
    return NextResponse.json({ error: "Portal payload failed finance safety guard" }, { status: 500 });
  }
  return NextResponse.json(payload);
}
