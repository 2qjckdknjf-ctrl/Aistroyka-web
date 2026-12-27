/**
 * GET /api/v1/projects/:id/change-orders/:changeOrderId/impact-preview
 * Manager-only bounded construction change impact preview. Advisory; does not reschedule or purchase.
 */

import { NextResponse } from "next/server";
import { createClientFromRequest } from "@/lib/supabase/server";
import {
  getTenantContextFromRequest,
  requireTenant,
  TenantRequiredError,
  TenantForbiddenError,
} from "@/lib/tenant";
import { getChangeImpactPreviewForManager } from "@/lib/domain/change-impact/change-impact.service";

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

  const url = new URL(request.url);
  const supabase = await createClientFromRequest(request);
  const { data, error } = await getChangeImpactPreviewForManager(supabase, ctx, projectId, changeOrderId, {
    fixtureId: url.searchParams.get("fixture"),
    expectedDigest: url.searchParams.get("expected_digest"),
  });
  if (error === "Insufficient rights") return NextResponse.json({ error }, { status: 403 });
  if (error === "Tenant required") return NextResponse.json({ error }, { status: 401 });
  if (error === "STALE_PREVIEW") return NextResponse.json({ error, code: "STALE_PREVIEW" }, { status: 409 });
  if (!data) return NextResponse.json({ error: error || "Not found" }, { status: 404 });
  return NextResponse.json({ data, audience: "manager" });
}
