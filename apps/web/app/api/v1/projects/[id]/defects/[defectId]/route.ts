/**
 * GET/PATCH /api/v1/projects/:id/defects/:defectId
 */

import { NextResponse } from "next/server";
import { createClientFromRequest } from "@/lib/supabase/server";
import {
  getTenantContextFromRequest,
  requireTenant,
  TenantRequiredError,
  TenantForbiddenError,
} from "@/lib/tenant";
import { getDefectDetail, patchDefectManager } from "@/lib/domain/defects/defects.service";
import { canManageDefects } from "@/lib/domain/defects/defects.policy";
import { actorDisplayLabel, actorLabelForId, resolveTenantActorLabels } from "@/lib/domain/team/tenant-actor-labels";
import { parseDefectSeverity } from "@/lib/domain/defects/defects.severity";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string; defectId: string }> }) {
  const { id: projectId, defectId } = await context.params;
  if (!projectId || !defectId) return NextResponse.json({ error: "Missing id" }, { status: 400 });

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
  const { data, error } = await getDefectDetail(supabase, ctx, projectId, defectId);
  if (error === "Insufficient rights") return NextResponse.json({ error }, { status: 403 });
  if (!data) return NextResponse.json({ error: error || "Not found" }, { status: 404 });

  const isManager = await canManageDefects(supabase, ctx, projectId);
  if (isManager && data && "events" in data && Array.isArray(data.events) && "created_by" in data) {
    const labels = await resolveTenantActorLabels(supabase, ctx.tenantId!, [
      ...data.events.map((e) => e.actor_user_id),
      data.created_by,
      data.assigned_to ?? "",
      data.resolved_by ?? "",
    ]);
    return NextResponse.json({
      data: {
        ...data,
        created_by_label: actorLabelForId(data.created_by, labels),
        assigned_to_label: actorLabelForId(data.assigned_to, labels),
        resolved_by_label: actorLabelForId(data.resolved_by, labels),
        events: data.events.map((e) => ({
          ...e,
          actor_label: actorDisplayLabel(e.actor_user_id, labels[e.actor_user_id]),
        })),
      },
      audience: "manager",
    });
  }
  return NextResponse.json({ data, audience: isManager ? "manager" : "stakeholder" });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string; defectId: string }> }) {
  const { id: projectId, defectId } = await context.params;
  if (!projectId || !defectId) return NextResponse.json({ error: "Missing id" }, { status: 400 });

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

  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  let severity: ReturnType<typeof parseDefectSeverity> | undefined;
  if (body.severity !== undefined) {
    severity = parseDefectSeverity(body.severity);
    if (!severity.ok) return NextResponse.json({ error: "Invalid severity" }, { status: 400 });
  }

  const supabase = await createClientFromRequest(request);
  const { ok, error } = await patchDefectManager(supabase, ctx, projectId, defectId, {
    title: typeof body.title === "string" ? body.title : undefined,
    description: body.description === undefined ? undefined : typeof body.description === "string" ? body.description : null,
    is_blocking: typeof body.is_blocking === "boolean" ? body.is_blocking : undefined,
    assigned_to: body.assigned_to === undefined ? undefined : typeof body.assigned_to === "string" ? body.assigned_to : null,
    due_date: body.due_date === undefined ? undefined : typeof body.due_date === "string" ? body.due_date : null,
    linked_milestone_id: body.linked_milestone_id === undefined ? undefined : typeof body.linked_milestone_id === "string" ? body.linked_milestone_id : null,
    linked_document_id: body.linked_document_id === undefined ? undefined : typeof body.linked_document_id === "string" ? body.linked_document_id : null,
    linked_discussion_id: body.linked_discussion_id === undefined ? undefined : typeof body.linked_discussion_id === "string" ? body.linked_discussion_id : null,
    linked_request_id: body.linked_request_id === undefined ? undefined : typeof body.linked_request_id === "string" ? body.linked_request_id : null,
    severity: severity?.ok ? severity.severity : undefined,
  });
  if (error === "Insufficient rights") return NextResponse.json({ error }, { status: 403 });
  if (!ok) return NextResponse.json({ error: error || "Update failed" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
