/**
 * GET/POST /api/v1/ugc/reports
 * In-workspace reports of content or another member. Persists through support tickets
 * so tenant owners/admins can review them without a new hosted table.
 */

import { NextResponse } from "next/server";
import { createClientFromRequest, getSessionUser, ServiceRoleForbiddenError } from "@/lib/supabase/server";
import { getTenantForCurrentUser } from "@/lib/api/engine";
import { getRoleInTenant } from "@/lib/auth/tenant";
import { apiError } from "@/lib/api-gateway/api-response";
import { parseUgcReportInput } from "@/lib/ugc/ugc-report";
import { createUgcReport, listOwnUgcReports } from "@/lib/ugc/ugc-report.service";

export const dynamic = "force-dynamic";

async function sessionClient(request: Request) {
  try {
    return await createClientFromRequest(request);
  } catch (error) {
    if (error instanceof ServiceRoleForbiddenError) return null;
    throw error;
  }
}

export async function GET(request: Request) {
  const supabase = await sessionClient(request);
  if (!supabase) {
    return NextResponse.json(apiError("forbidden", "Forbidden."), { status: 403 });
  }
  const user = await getSessionUser(supabase);
  if (!user) {
    return NextResponse.json(apiError("auth_required", "Sign in is required."), { status: 401 });
  }
  const result = await listOwnUgcReports(supabase, user.id);
  if (!result.ok) {
    return NextResponse.json(apiError(result.code, result.message), { status: result.status });
  }
  return NextResponse.json({ data: result.reports });
}

export async function POST(request: Request) {
  const supabase = await sessionClient(request);
  if (!supabase) {
    return NextResponse.json(apiError("forbidden", "Forbidden."), { status: 403 });
  }
  const user = await getSessionUser(supabase);
  if (!user) {
    return NextResponse.json(apiError("auth_required", "Sign in is required."), { status: 401 });
  }

  const parsed = parseUgcReportInput(await request.json().catch(() => null));
  if (!parsed.ok) {
    return NextResponse.json(apiError(parsed.code, parsed.message), { status: 400 });
  }

  const tenantId = await getTenantForCurrentUser(supabase);
  if (tenantId) {
    const role = await getRoleInTenant(supabase, tenantId);
    if (!role) {
      return NextResponse.json(apiError("forbidden", "Internal workspace membership is required."), { status: 403 });
    }
  }
  const result = await createUgcReport({
    supabase,
    reporterUserId: user.id,
    tenantId,
    report: parsed.value,
  });
  if (!result.ok) {
    return NextResponse.json(apiError(result.code, result.message), { status: result.status });
  }
  return NextResponse.json({ data: result.ticket }, { status: 201 });
}
