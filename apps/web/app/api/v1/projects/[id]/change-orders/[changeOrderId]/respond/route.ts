/**
 * POST /api/v1/projects/:id/change-orders/:changeOrderId/respond
 */

import { NextResponse } from "next/server";
import { createClientFromRequest } from "@/lib/supabase/server";
import { getTenantContextFromRequest, requireTenant, TenantRequiredError } from "@/lib/tenant";
import { respondToChangeOrderByCustomer } from "@/lib/domain/change-orders/change-orders.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; changeOrderId: string }> }
) {
  const { id: projectId, changeOrderId } = await context.params;
  if (!projectId || !changeOrderId) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const ctx = await getTenantContextFromRequest(request);
  try {
    requireTenant(ctx);
  } catch (e) {
    if (e instanceof TenantRequiredError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
  const body = await request.json().catch(() => ({}));
  const decision = body.decision === "approve" ? "approve" : body.decision === "reject" ? "reject" : null;
  if (!decision) return NextResponse.json({ error: "decision must be approve or reject" }, { status: 400 });
  const expectedUpdatedAt =
    typeof body.expected_updated_at === "string"
      ? body.expected_updated_at
      : typeof body.updated_at === "string"
        ? body.updated_at
        : "";
  if (!expectedUpdatedAt.trim()) {
    return NextResponse.json({ error: "expected_updated_at required" }, { status: 400 });
  }
  const supabase = await createClientFromRequest(request);
  const { data, error } = await respondToChangeOrderByCustomer(supabase, ctx, projectId, changeOrderId, decision, {
    expectedUpdatedAt,
  });
  if (error === "Insufficient rights") return NextResponse.json({ error }, { status: 403 });
  if (error === "Conflict") {
    return NextResponse.json({ error, code: "CONFLICT" }, { status: 409 });
  }
  if (error === "expected_updated_at required") {
    return NextResponse.json({ error }, { status: 400 });
  }
  if (!data) return NextResponse.json({ error: error || "Respond failed" }, { status: 400 });
  return NextResponse.json({ data });
}
