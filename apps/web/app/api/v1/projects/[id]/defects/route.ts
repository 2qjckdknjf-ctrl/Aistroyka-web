/**
 * GET/POST /api/v1/projects/:id/defects
 */

import { NextResponse } from "next/server";
import { createClientFromRequest } from "@/lib/supabase/server";
import {
  getTenantContextFromRequest,
  requireTenant,
  TenantRequiredError,
  TenantForbiddenError,
} from "@/lib/tenant";
import {
  createDefectManager,
  createDefectStakeholder,
  listDefects,
} from "@/lib/domain/defects/defects.service";
import { canManageDefects, canReportDefectAsStakeholder } from "@/lib/domain/defects/defects.policy";
import type { DefectStatus } from "@/lib/domain/defects/defects.types";
import { parseDefectSeverity } from "@/lib/domain/defects/defects.severity";
import { getAdminClient } from "@/lib/supabase/admin";
import {
  getCachedResponse,
  storeResponse,
  IDEMPOTENCY_HEADER,
} from "@/lib/platform/idempotency/idempotency.service";

export const dynamic = "force-dynamic";

const POST_ROUTE_KEY = "POST /api/v1/projects/:id/defects";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await context.params;
  if (!projectId) return NextResponse.json({ error: "Missing project id" }, { status: 400 });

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
  const { data, error } = await listDefects(supabase, ctx, projectId);
  if (error === "Insufficient rights") return NextResponse.json({ error }, { status: 403 });
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await context.params;
  if (!projectId) return NextResponse.json({ error: "Missing project id" }, { status: 400 });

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

  // T12: replay of the same create request returns one result (no double punch item).
  const idempotencyKey = request.headers.get(IDEMPOTENCY_HEADER)?.trim();
  const routeKey = `${POST_ROUTE_KEY}:${projectId}`;
  if (idempotencyKey && ctx.tenantId && ctx.userId) {
    const admin = getAdminClient();
    if (admin) {
      const cached = await getCachedResponse(admin, idempotencyKey, ctx.tenantId, ctx.userId, routeKey);
      if (cached) return NextResponse.json(cached.response as object, { status: cached.statusCode });
    }
  }

  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const supabase = await createClientFromRequest(request);

  if (await canManageDefects(supabase, ctx, projectId)) {
    const severityParsed = parseDefectSeverity(body.severity);
    if (!severityParsed.ok) return NextResponse.json({ error: "Invalid severity" }, { status: 400 });
    const { data, error } = await createDefectManager(supabase, ctx, projectId, {
      title: typeof body.title === "string" ? body.title : "",
      description: typeof body.description === "string" ? body.description : null,
      is_blocking: typeof body.is_blocking === "boolean" ? body.is_blocking : undefined,
      assigned_to: typeof body.assigned_to === "string" ? body.assigned_to : null,
      due_date: typeof body.due_date === "string" ? body.due_date : null,
      linked_milestone_id: typeof body.linked_milestone_id === "string" ? body.linked_milestone_id : null,
      linked_document_id: typeof body.linked_document_id === "string" ? body.linked_document_id : null,
      linked_discussion_id: typeof body.linked_discussion_id === "string" ? body.linked_discussion_id : null,
      linked_request_id: typeof body.linked_request_id === "string" ? body.linked_request_id : null,
      initial_status: body.initial_status as DefectStatus | undefined,
      recurrence_of: typeof body.recurrence_of === "string" ? body.recurrence_of : null,
      severity: severityParsed.severity,
    });
    if (error === "Insufficient rights") return NextResponse.json({ error }, { status: 403 });
    if (!data) return NextResponse.json({ error: error || "Create failed" }, { status: 400 });
    const payload = { data };
    if (idempotencyKey && ctx.tenantId && ctx.userId) {
      const adminClient = getAdminClient();
      if (adminClient) {
        await storeResponse(adminClient, idempotencyKey, ctx.tenantId, ctx.userId, routeKey, payload, 200);
      }
    }
    return NextResponse.json(payload);
  }

  if (await canReportDefectAsStakeholder(supabase, ctx, projectId)) {
    const { data, error } = await createDefectStakeholder(supabase, ctx, projectId, {
      title: typeof body.title === "string" ? body.title : "",
      description: typeof body.description === "string" ? body.description : null,
      is_blocking: typeof body.is_blocking === "boolean" ? body.is_blocking : undefined,
    });
    if (error === "Insufficient rights") return NextResponse.json({ error }, { status: 403 });
    if (!data) return NextResponse.json({ error: error || "Create failed" }, { status: 400 });
    const payload = { data };
    if (idempotencyKey && ctx.tenantId && ctx.userId) {
      const adminClient = getAdminClient();
      if (adminClient) {
        await storeResponse(adminClient, idempotencyKey, ctx.tenantId, ctx.userId, routeKey, payload, 200);
      }
    }
    return NextResponse.json(payload);
  }

  return NextResponse.json({ error: "Insufficient rights" }, { status: 403 });
}
