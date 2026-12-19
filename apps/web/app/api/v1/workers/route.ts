import { NextResponse } from "next/server";
import { createClientFromRequest } from "@/lib/supabase/server";
import { getTenantContextFromRequest, requireTenant, TenantRequiredError } from "@/lib/tenant";
import { listWorkersWithLastActivity } from "@/lib/domain/workers/worker-list.repository";
import { attachUserLabels, resolveTenantScopedUserLabels } from "@/lib/domain/workers/worker-labels";

export const dynamic = "force-dynamic";

/** GET /api/v1/workers — list workers with last day/report (tenant-scoped, read-only). */
export async function GET(request: Request) {
  const ctx = await getTenantContextFromRequest(request);
  try {
    requireTenant(ctx);
  } catch (e) {
    if (e instanceof TenantRequiredError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const url = new URL(request.url);
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "100", 10) || 100, 200);
  const supabase = await createClientFromRequest(request);
  const rows = await listWorkersWithLastActivity(supabase, ctx.tenantId!, limit);
  const labels = await resolveTenantScopedUserLabels(
    supabase,
    ctx.tenantId!,
    rows.map((row) => row.user_id)
  );
  return NextResponse.json({ data: attachUserLabels(rows, labels) });
}
