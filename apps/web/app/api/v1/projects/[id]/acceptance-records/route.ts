/**
 * GET/POST /api/v1/projects/:id/acceptance-records
 * Dubai ACCEPTANCE UX T05/T07/T08 — internal manager records (front loss, crew return,
 * partial delivery quantities, zone handover). Not exposed to portal/stakeholder roles.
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
  acceptanceErrorStatus,
  createAcceptanceRecord,
  listAcceptanceRecords,
} from "@/lib/domain/acceptance-records/acceptance-records.service";
import { isAcceptanceRecordKind } from "@/lib/domain/acceptance-records/acceptance-records.logic";

export const dynamic = "force-dynamic";

async function resolveContext(request: Request) {
  let ctx: Awaited<ReturnType<typeof getTenantContextFromRequest>>;
  try {
    ctx = await getTenantContextFromRequest(request);
  } catch (e) {
    if (e instanceof TenantForbiddenError) {
      return { response: NextResponse.json({ error: e.message }, { status: 403 }) };
    }
    throw e;
  }
  try {
    requireTenant(ctx);
  } catch (e) {
    if (e instanceof TenantRequiredError) {
      return { response: NextResponse.json({ error: e.message }, { status: 401 }) };
    }
    throw e;
  }
  return { ctx };
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await context.params;
  if (!projectId) return NextResponse.json({ error: "Missing project id" }, { status: 400 });

  const resolved = await resolveContext(request);
  if ("response" in resolved) return resolved.response;

  const kindParam = new URL(request.url).searchParams.get("kind")?.trim();
  if (kindParam && !isAcceptanceRecordKind(kindParam)) {
    return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
  }

  const supabase = await createClientFromRequest(request);
  const { data, error } = await listAcceptanceRecords(supabase, resolved.ctx, projectId, {
    kind: kindParam || undefined,
  });
  if (error) return NextResponse.json({ error }, { status: acceptanceErrorStatus(error) });
  return NextResponse.json({ data });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await context.params;
  if (!projectId) return NextResponse.json({ error: "Missing project id" }, { status: 400 });

  const resolved = await resolveContext(request);
  if ("response" in resolved) return resolved.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const supabase = await createClientFromRequest(request);
  const { data, error } = await createAcceptanceRecord(supabase, resolved.ctx, projectId, body);
  if (error) return NextResponse.json({ error }, { status: acceptanceErrorStatus(error) });
  return NextResponse.json({ data }, { status: 201 });
}
