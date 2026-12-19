import type { SupabaseClient } from "@supabase/supabase-js";
import type { TenantContext } from "@/lib/tenant/tenant.types";
import * as changeOrders from "@/lib/domain/change-orders/change-orders.repository";
import {
  canManageChangeOrders,
  canReadChangeOrders,
} from "@/lib/domain/change-orders/change-orders.policy";
import { getById as getDocumentById } from "@/lib/domain/documents/document.repository";
import { getById as getMilestoneById } from "@/lib/domain/milestones/milestone.repository";
import {
  buildChangeImpactPreview,
  resolveImpactGraph,
  toPublicChangeImpactPreview,
} from "./change-impact.preview";
import type {
  ChangeImpactPreviewManager,
  ChangeImpactPreviewPublic,
  ChangeOrderImpactSource,
} from "./change-impact.types";
import type { ChangeOrderRow } from "@/lib/domain/change-orders/change-orders.types";

function toSource(row: ChangeOrderRow): ChangeOrderImpactSource {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    updated_at: row.updated_at,
    currency: row.currency || "RUB",
    schedule_delta_days: row.schedule_delta_days,
    budget_delta_amount: row.budget_delta_amount != null ? Number(row.budget_delta_amount) : null,
    customer_amount_delta: row.customer_amount_delta != null ? Number(row.customer_amount_delta) : null,
    linked_document_id: row.linked_document_id,
    linked_milestone_id: row.linked_milestone_id,
  };
}

async function linkedPresence(
  supabase: SupabaseClient,
  tenantId: string,
  row: ChangeOrderRow
): Promise<{ document: boolean | null; milestone: boolean | null }> {
  const document = row.linked_document_id
    ? (await getDocumentById(supabase, row.linked_document_id, tenantId)) != null
    : null;
  const milestone = row.linked_milestone_id
    ? (await getMilestoneById(supabase, row.linked_milestone_id, tenantId)) != null
    : null;
  return { document, milestone };
}

export async function getChangeImpactPreviewForManager(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string,
  changeOrderId: string,
  opts?: { fixtureId?: string | null; expectedDigest?: string | null }
): Promise<{ data: ChangeImpactPreviewManager | null; error: string }> {
  if (!ctx.tenantId || !ctx.userId) return { data: null, error: "Tenant required" };
  if (!(await canManageChangeOrders(supabase, ctx, projectId))) {
    return { data: null, error: "Insufficient rights" };
  }
  const row = await changeOrders.getById(supabase, changeOrderId, ctx.tenantId);
  if (!row || row.project_id !== projectId) return { data: null, error: "Not found" };
  const source = toSource(row);
  const presence = await linkedPresence(supabase, ctx.tenantId, row);
  const preview = buildChangeImpactPreview({
    source,
    graph: resolveImpactGraph(source, { fixtureId: opts?.fixtureId }),
    linkedDocumentPresent: presence.document,
    linkedMilestonePresent: presence.milestone,
  });
  if (opts?.expectedDigest && opts.expectedDigest !== preview.digest) {
    return { data: null, error: "STALE_PREVIEW" };
  }
  return { data: preview, error: "" };
}

export async function getChangeImpactPreviewForPortal(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string,
  changeOrderId: string,
  opts?: { expectedDigest?: string | null }
): Promise<{ data: ChangeImpactPreviewPublic | null; error: string }> {
  if (!ctx.tenantId || !ctx.userId) return { data: null, error: "Tenant required" };
  if (!(await canReadChangeOrders(supabase, ctx, projectId))) {
    return { data: null, error: "Insufficient rights" };
  }
  const row = await changeOrders.getById(supabase, changeOrderId, ctx.tenantId);
  if (!row || row.project_id !== projectId) return { data: null, error: "Not found" };
  if (row.status === "draft") return { data: null, error: "Not found" };
  const source = toSource(row);
  const presence = await linkedPresence(supabase, ctx.tenantId, row);
  const preview = toPublicChangeImpactPreview(
    buildChangeImpactPreview({
      source,
      graph: resolveImpactGraph(source),
      linkedDocumentPresent: presence.document,
      linkedMilestonePresent: presence.milestone,
    })
  );
  if (opts?.expectedDigest && opts.expectedDigest !== preview.digest) {
    return { data: null, error: "STALE_PREVIEW" };
  }
  return { data: preview, error: "" };
}
