import type { SupabaseClient } from "@supabase/supabase-js";
import type { TenantContext } from "@/lib/tenant/tenant.types";
import {
  canManageProjects,
  canReadProjects,
  isPortalOnlyStakeholderRole,
} from "@/lib/tenant/tenant.policy";
import { getById as getProjectById } from "@/lib/domain/projects/project.repository";
import { emitAudit } from "@/lib/observability/audit.service";
import { parseAcceptanceRecordInput } from "./acceptance-records.logic";
import type { AcceptanceRecord, AcceptanceRecordInput } from "./acceptance-records.types";

const COLUMNS = "id, tenant_id, project_id, kind, payload, created_by, created_at";

export const ACCEPTANCE_SCHEMA_UNAVAILABLE = "SCHEMA_UNAVAILABLE";

export function isAcceptanceSchemaUnavailable(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = (error.message ?? "").toLowerCase();
  const code = error.code ?? "";
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("schema cache") ||
    (msg.includes("project_acceptance_records") && (msg.includes("does not exist") || msg.includes("could not find")))
  );
}

export function gateAcceptanceAccess(ctx: TenantContext, write: boolean): string | null {
  if (isPortalOnlyStakeholderRole(ctx)) return "Portal access not allowed";
  if (!ctx.tenantId) return "Tenant required";
  if (write ? !canManageProjects(ctx) : !canReadProjects(ctx)) return "Insufficient rights";
  return null;
}

export async function listAcceptanceRecords(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string,
  opts?: { kind?: string; limit?: number }
): Promise<{ data: AcceptanceRecord[]; error: string }> {
  const gate = gateAcceptanceAccess(ctx, false);
  if (gate) return { data: [], error: gate };
  const project = await getProjectById(supabase, projectId, ctx.tenantId);
  if (!project) return { data: [], error: "Project not found" };

  let q = supabase
    .from("project_acceptance_records")
    .select(COLUMNS)
    .eq("tenant_id", ctx.tenantId)
    .eq("project_id", projectId);
  if (opts?.kind) q = q.eq("kind", opts.kind);
  const { data, error } = await q
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(opts?.limit ?? 100, 1), 200));
  if (error) {
    return { data: [], error: isAcceptanceSchemaUnavailable(error) ? ACCEPTANCE_SCHEMA_UNAVAILABLE : "Load failed" };
  }
  return { data: (data ?? []) as AcceptanceRecord[], error: "" };
}

export async function createAcceptanceRecord(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string,
  body: unknown
): Promise<{ data: AcceptanceRecord | null; error: string }> {
  const gate = gateAcceptanceAccess(ctx, true);
  if (gate) return { data: null, error: gate };

  const parsed = parseAcceptanceRecordInput(body);
  if (!parsed.ok) return { data: null, error: parsed.error };
  const input: AcceptanceRecordInput = parsed.value;

  const project = await getProjectById(supabase, projectId, ctx.tenantId);
  if (!project) return { data: null, error: "Project not found" };

  // T05: crew return must reference an existing front-loss record in this project.
  if (input.kind === "crew_return_confirmation") {
    const { data: front, error: frontError } = await supabase
      .from("project_acceptance_records")
      .select("id")
      .eq("tenant_id", ctx.tenantId)
      .eq("project_id", projectId)
      .eq("kind", "front_loss")
      .eq("id", input.payload.front_loss_id)
      .maybeSingle();
    if (isAcceptanceSchemaUnavailable(frontError)) {
      return { data: null, error: ACCEPTANCE_SCHEMA_UNAVAILABLE };
    }
    if (frontError) return { data: null, error: "Load failed" };
    if (!front) return { data: null, error: "front_loss_id not found" };
  }

  const { data, error } = await supabase
    .from("project_acceptance_records")
    .insert({
      tenant_id: ctx.tenantId,
      project_id: projectId,
      kind: input.kind,
      payload: input.payload,
      created_by: ctx.userId,
    })
    .select(COLUMNS)
    .single();
  if (isAcceptanceSchemaUnavailable(error)) return { data: null, error: ACCEPTANCE_SCHEMA_UNAVAILABLE };
  if (error || !data) return { data: null, error: "Create failed" };

  const row = data as AcceptanceRecord;
  await emitAudit(supabase, {
    tenant_id: ctx.tenantId,
    user_id: ctx.userId,
    action: `acceptance_${input.kind}_recorded`,
    resource_type: "project_acceptance_record",
    resource_id: row.id,
    details: { project_id: projectId, kind: input.kind },
  });
  return { data: row, error: "" };
}

export function acceptanceErrorStatus(error: string): number {
  if (error === "Not found" || error === "Project not found" || error === "front_loss_id not found") return 404;
  if (error === "Insufficient rights" || error === "Portal access not allowed") return 403;
  if (error === "Tenant required") return 401;
  if (error === ACCEPTANCE_SCHEMA_UNAVAILABLE) return 503;
  if (error === "Create failed" || error === "Load failed") return 500;
  return 400;
}
