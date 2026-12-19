import type { SupabaseClient } from "@supabase/supabase-js";
import type { TenantContext } from "@/lib/tenant/tenant.types";
import * as repo from "./defects.repository";
import {
  canManageDefects,
  canReadDefects,
  canReportDefectAsStakeholder,
} from "./defects.policy";
import type {
  DefectClosureBasis,
  DefectEventRow,
  DefectListItem,
  DefectPublicDetail,
  DefectRow,
  DefectSeverity,
  DefectStatus,
} from "./defects.types";
import { parseDefectSeverity } from "./defects.severity";
import {
  defectTransitionAllowed,
  formatClosureResolutionNote,
  formatDuplicateClosureNote,
  formatRecurrenceOpenNote,
  isDefectId,
} from "./defects.transitions";

const STATUSES: DefectStatus[] = [
  "open",
  "in_progress",
  "ready_for_verification",
  "resolved",
  "closed",
];

function toPublicDetail(row: DefectRow): DefectPublicDetail {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    is_blocking: row.is_blocking,
    due_date: row.due_date,
    has_assignee: row.assigned_to != null,
    resolution_note: row.resolution_note,
    resolved_at: row.resolved_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function listDefects(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string
): Promise<{ data: DefectListItem[] | null; error: string }> {
  if (!ctx.tenantId || !ctx.userId) return { data: null, error: "Tenant required" };
  if (!(await canReadDefects(supabase, ctx, projectId))) {
    return { data: null, error: "Insufficient rights" };
  }
  const rows = await repo.listByProject(supabase, projectId, ctx.tenantId);
  return { data: rows, error: "" };
}

export async function getDefectDetail(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string,
  defectId: string
): Promise<{
  data: (DefectRow & { events: DefectEventRow[] }) | DefectPublicDetail | null;
  error: string;
}> {
  if (!ctx.tenantId || !ctx.userId) return { data: null, error: "Tenant required" };
  if (!(await canReadDefects(supabase, ctx, projectId))) {
    return { data: null, error: "Insufficient rights" };
  }
  const row = await repo.getById(supabase, defectId, ctx.tenantId);
  if (!row || row.project_id !== projectId) return { data: null, error: "Not found" };
  const events = await repo.listEvents(supabase, defectId, ctx.tenantId);
  const isMgr = await canManageDefects(supabase, ctx, projectId);
  if (isMgr) {
    return { data: { ...row, events }, error: "" };
  }
  return { data: toPublicDetail(row), error: "" };
}

export async function createDefectManager(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string,
  input: {
    title: string;
    description?: string | null;
    is_blocking?: boolean;
    assigned_to?: string | null;
    due_date?: string | null;
    linked_milestone_id?: string | null;
    linked_document_id?: string | null;
    linked_discussion_id?: string | null;
    linked_request_id?: string | null;
    initial_status?: DefectStatus;
    /** T16: prior closed/verified defect this card continues (same project). */
    recurrence_of?: string | null;
    severity?: DefectSeverity | null;
  }
): Promise<{ data: DefectListItem | null; error: string }> {
  if (!ctx.tenantId || !ctx.userId) return { data: null, error: "Tenant required" };
  if (!(await canManageDefects(supabase, ctx, projectId))) {
    return { data: null, error: "Insufficient rights" };
  }
  const title = input.title?.trim() ?? "";
  if (title.length < 1) return { data: null, error: "Title required" };
  const status = input.initial_status ?? "open";
  if (!STATUSES.includes(status)) return { data: null, error: "Invalid status" };
  if (status !== "open" && status !== "in_progress") {
    return { data: null, error: "Create only supports open or in_progress" };
  }
  const parsedSeverity = parseDefectSeverity(input.severity ?? null);
  if (!parsedSeverity.ok) return { data: null, error: "Invalid severity" };

  let openNote: string | null = null;
  const recurrenceOf = input.recurrence_of?.trim() ?? "";
  if (recurrenceOf.length > 0) {
    if (!isDefectId(recurrenceOf)) {
      return { data: null, error: "recurrence_of must be a valid defect id" };
    }
    const prior = await repo.getById(supabase, recurrenceOf, ctx.tenantId);
    if (!prior || prior.project_id !== projectId) {
      return { data: null, error: "Prior defect for recurrence not found in this project" };
    }
    // Prior must have been through a closure or verified fix so history is meaningful.
    const priorClosed =
      prior.status === "closed" ||
      prior.status === "resolved" ||
      (typeof prior.resolution_note === "string" && prior.resolution_note.length > 0) ||
      prior.resolved_at != null;
    if (!priorClosed) {
      return {
        data: null,
        error: "recurrence_of must point at a previously closed or resolved defect",
      };
    }
    openNote = formatRecurrenceOpenNote(recurrenceOf, "post-handover recurrence");
  }

  const row = await repo.insertDefect(supabase, {
    tenant_id: ctx.tenantId,
    project_id: projectId,
    title,
    description: input.description ?? null,
    status,
    is_blocking: input.is_blocking ?? false,
    assigned_to: input.assigned_to ?? null,
    due_date: input.due_date ?? null,
    linked_milestone_id: input.linked_milestone_id ?? null,
    linked_document_id: input.linked_document_id ?? null,
    linked_discussion_id: input.linked_discussion_id ?? null,
    linked_request_id: input.linked_request_id ?? null,
    created_by: ctx.userId,
    severity: parsedSeverity.severity,
  });
  if (!row) return { data: null, error: "Create failed" };

  await repo.insertEvent(supabase, {
    tenant_id: ctx.tenantId,
    project_id: projectId,
    defect_id: row.id,
    from_status: null,
    to_status: status,
    actor_user_id: ctx.userId,
    note: openNote,
  });

  return {
    data: {
      id: row.id,
      title: row.title,
      status: row.status,
      is_blocking: row.is_blocking,
      due_date: row.due_date,
      severity: row.severity,
      updated_at: row.updated_at,
    },
    error: "",
  };
}

export async function createDefectStakeholder(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string,
  input: { title: string; description?: string | null; is_blocking?: boolean }
): Promise<{ data: DefectListItem | null; error: string }> {
  if (!ctx.tenantId || !ctx.userId) return { data: null, error: "Tenant required" };
  if (!(await canReportDefectAsStakeholder(supabase, ctx, projectId))) {
    return { data: null, error: "Insufficient rights" };
  }
  const title = input.title?.trim() ?? "";
  if (title.length < 1) return { data: null, error: "Title required" };

  const row = await repo.insertDefect(supabase, {
    tenant_id: ctx.tenantId,
    project_id: projectId,
    title,
    description: input.description ?? null,
    status: "open",
    is_blocking: input.is_blocking ?? false,
    assigned_to: null,
    due_date: null,
    linked_milestone_id: null,
    linked_document_id: null,
    linked_discussion_id: null,
    linked_request_id: null,
    created_by: ctx.userId,
  });
  if (!row) return { data: null, error: "Create failed" };
  return {
    data: {
      id: row.id,
      title: row.title,
      status: row.status,
      is_blocking: row.is_blocking,
      due_date: row.due_date,
      severity: row.severity,
      updated_at: row.updated_at,
    },
    error: "",
  };
}

export async function patchDefectManager(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string,
  defectId: string,
  input: Partial<{
    title: string;
    description: string | null;
    is_blocking: boolean;
    assigned_to: string | null;
    due_date: string | null;
    linked_milestone_id: string | null;
    linked_document_id: string | null;
    linked_discussion_id: string | null;
    linked_request_id: string | null;
    severity: DefectSeverity | null;
  }>
): Promise<{ ok: boolean; error: string }> {
  if (!ctx.tenantId || !ctx.userId) return { ok: false, error: "Tenant required" };
  if (!(await canManageDefects(supabase, ctx, projectId))) {
    return { ok: false, error: "Insufficient rights" };
  }
  const row = await repo.getById(supabase, defectId, ctx.tenantId);
  if (!row || row.project_id !== projectId) return { ok: false, error: "Not found" };
  if (row.status === "closed") return { ok: false, error: "Defect is closed" };

  const patch: Parameters<typeof repo.updateDefect>[3] = {};
  if (input.title !== undefined) {
    const t = input.title.trim();
    if (t.length < 1) return { ok: false, error: "Title required" };
    patch.title = t;
  }
  if (input.description !== undefined) patch.description = input.description;
  if (input.is_blocking !== undefined) patch.is_blocking = input.is_blocking;
  if (input.assigned_to !== undefined) patch.assigned_to = input.assigned_to;
  if (input.due_date !== undefined) patch.due_date = input.due_date;
  if (input.linked_milestone_id !== undefined) patch.linked_milestone_id = input.linked_milestone_id;
  if (input.linked_document_id !== undefined) patch.linked_document_id = input.linked_document_id;
  if (input.linked_discussion_id !== undefined) patch.linked_discussion_id = input.linked_discussion_id;
  if (input.linked_request_id !== undefined) patch.linked_request_id = input.linked_request_id;
  if (input.severity !== undefined) {
    const parsedSeverity = parseDefectSeverity(input.severity);
    if (!parsedSeverity.ok) return { ok: false, error: "Invalid severity" };
    patch.severity = parsedSeverity.severity;
  }

  const ok = await repo.updateDefect(supabase, defectId, ctx.tenantId, patch);
  return ok ? { ok: true, error: "" } : { ok: false, error: "Update failed" };
}

export async function transitionDefect(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string,
  defectId: string,
  toStatus: DefectStatus,
  note?: string | null,
  resolutionNote?: string | null,
  closureBasis?: DefectClosureBasis | null,
  duplicateOf?: string | null
): Promise<{ ok: boolean; error: string }> {
  if (!ctx.tenantId || !ctx.userId) return { ok: false, error: "Tenant required" };
  if (!(await canManageDefects(supabase, ctx, projectId))) {
    return { ok: false, error: "Insufficient rights" };
  }
  const row = await repo.getById(supabase, defectId, ctx.tenantId);
  if (!row || row.project_id !== projectId) return { ok: false, error: "Not found" };
  if (!STATUSES.includes(toStatus)) return { ok: false, error: "Invalid status" };

  const gate = defectTransitionAllowed(row.status, toStatus, closureBasis ?? null);
  if (!gate.ok) return { ok: false, error: gate.error };

  const patch: Parameters<typeof repo.updateDefect>[3] = { status: toStatus };
  const now = new Date().toISOString();
  let eventNote = note?.trim() || null;

  // T13: assignee (executor) cannot self-accept verification/resolution.
  if (toStatus === "resolved" && row.assigned_to && row.assigned_to === ctx.userId) {
    return {
      ok: false,
      error: "Independent acceptor required — assignee cannot resolve their own defect",
    };
  }

  if (toStatus === "resolved") {
    const rn = resolutionNote?.trim() ?? "";
    if (rn.length < 1) return { ok: false, error: "Resolution note required" };
    patch.resolution_note = rn;
    patch.resolved_at = now;
    patch.resolved_by = ctx.userId;
  }

  if (toStatus === "closed" && (row.status === "open" || row.status === "in_progress")) {
    // T02: critical defects cannot skip the verification path.
    if (row.severity === "critical") {
      return {
        ok: false,
        error: "Critical defects require verified_fix via ready_for_verification → resolved → closed",
      };
    }
    const reason = (resolutionNote ?? note)?.trim() ?? "";
    if (reason.length < 1) {
      return { ok: false, error: "Early close requires resolution_note (or note) with a concrete basis" };
    }
    const basis = closureBasis as DefectClosureBasis;

    let tagged = formatClosureResolutionNote(basis, reason);
    if (basis === "duplicate") {
      const primaryId = duplicateOf?.trim() ?? "";
      if (!isDefectId(primaryId) || primaryId === defectId) {
        return {
          ok: false,
          error: "duplicate closure requires duplicate_of pointing at a different primary defect id",
        };
      }
      const primary = await repo.getById(supabase, primaryId, ctx.tenantId);
      if (!primary || primary.project_id !== projectId) {
        return { ok: false, error: "Primary defect for duplicate not found in this project" };
      }
      // T03: primary blocker must remain active so handover stays blocked by the real item.
      if (["resolved", "closed"].includes(primary.status)) {
        return {
          ok: false,
          error: "Primary defect must still be open/in progress — duplicate cannot point at a closed item",
        };
      }
      tagged = formatDuplicateClosureNote(primaryId, reason);
    }

    patch.resolution_note = tagged;
    patch.resolved_at = now;
    patch.resolved_by = ctx.userId;
    // Keep optional internal note when it differs from the required reason.
    const internal = note?.trim() || "";
    eventNote =
      internal.length > 0 && internal !== reason ? `${tagged} | note: ${internal}` : tagged;
  }

  if (toStatus === "closed" && row.status === "resolved") {
    /* keep existing resolution fields; optional verified_fix tag in event */
    if (closureBasis === "verified_fix" || closureBasis == null) {
      const tag = "[verified_fix]";
      eventNote = eventNote ? `${tag} ${eventNote}` : tag;
    }
  }

  if (row.status === "closed" && toStatus === "open") {
    const reopenNote = note?.trim() ?? "";
    if (reopenNote.length < 1) {
      return { ok: false, error: "Reopen requires note preserving prior closure history" };
    }
    // T16: same-card recurrence after handover — keep lineage to this defect id in the event.
    eventNote = formatRecurrenceOpenNote(defectId, `[reopen] ${reopenNote}`);
    // Clear live resolution so portal/detail do not show a stale closed proof on an open defect.
    // Prior closure remains in project_defect_events.
    patch.resolution_note = null;
    patch.resolved_at = null;
    patch.resolved_by = null;
  }

  const ok = await repo.updateDefect(supabase, defectId, ctx.tenantId, patch);
  if (!ok) return { ok: false, error: "Update failed" };

  await repo.insertEvent(supabase, {
    tenant_id: ctx.tenantId,
    project_id: projectId,
    defect_id: defectId,
    from_status: row.status,
    to_status: toStatus,
    actor_user_id: ctx.userId,
    note: eventNote,
  });

  return { ok: true, error: "" };
}
