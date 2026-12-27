import { NextResponse } from "next/server";
import { createClientFromRequest } from "@/lib/supabase/server";
import { getTenantContextFromRequest, requireTenant, TenantRequiredError } from "@/lib/tenant";
import { canReviewReport } from "@/lib/domain/reports/report.policy";
import { listPendingApprovals } from "@/lib/domain/approvals/pending-approvals.service";
import { resolveTenantActorLabels } from "@/lib/domain/team/tenant-actor-labels";
import { actorDisplayLabel } from "@/lib/domain/team/tenant-actor-label";

export const dynamic = "force-dynamic";

/** GET /api/v1/approvals/pending — unified manager approvals workload. */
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

  if (!canReviewReport(ctx)) {
    return NextResponse.json({ error: "Insufficient rights" }, { status: 403 });
  }

  const url = new URL(request.url);
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "50", 10) || 50, 200);

  const supabase = await createClientFromRequest(request);
  try {
    const data = await listPendingApprovals(supabase, ctx.tenantId!, limit);
    const labels = await resolveTenantActorLabels(
      supabase,
      ctx.tenantId!,
      data.flatMap((item) => (item.kind === "report" ? [item.worker_id] : []))
    );
    return NextResponse.json({
      data: data.map((item) =>
        item.kind === "report"
          ? { ...item, worker_label: actorDisplayLabel(item.worker_id, labels[item.worker_id]) }
          : item
      ),
    });
  } catch {
    return NextResponse.json({ error: "Failed to load pending approvals" }, { status: 503 });
  }
}
