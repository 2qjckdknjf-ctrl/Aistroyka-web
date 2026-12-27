/**
 * Wave 4 Step 12 — explicit, explainable readiness rules (computed; not a generic rules engine).
 * Required-source query failures yield UNKNOWN (not zero blockers / READY).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import * as defectRepo from "@/lib/domain/defects/defects.repository";
import { getProjectSummary } from "@/lib/domain/projects/project-summary.repository";
import type { ProjectSummary } from "@/lib/domain/projects/project-summary.repository";
import type {
  HandoverBlocker,
  HandoverReadinessOutcome,
  HandoverReadinessResult,
} from "./project-handover.types";
import {
  PROJECT_HANDOVER_APPLICABLE_PROTOCOLS,
  blockersForApplicableProtocol,
} from "./handover-applicable-protocols";
import { handoverReadinessFingerprint } from "./handover-readiness.fingerprint";

const BLOCKING_CHANGE_ORDER_STATUSES = ["draft", "proposed", "under_review", "approved"] as const;

/**
 * T10: optional WIP `draft` documents (including task/zone-scoped drafts) do not
 * block project-level handover. Submitted/rejected/in-review docs still do.
 */
const BLOCKING_DOCUMENT_STATUSES = ["uploaded", "under_review", "rejected", "changes_requested"] as const;

const OPEN_DISCUSSION_STATUSES = ["open", "awaiting_stakeholder", "awaiting_manager"] as const;

type HeadCountResult = { count: number | null; error: { message?: string } | null };

function unavailableBlocker(
  code: string,
  title: string,
  detail: string,
  href: string | null
): HandoverBlocker {
  return {
    code,
    severity: "blocking",
    title,
    detail,
    count: 0,
    href,
  };
}

function resolveOutcome(blockers: HandoverBlocker[]): HandoverReadinessOutcome {
  if (blockers.some((b) => b.code.endsWith("_unavailable"))) {
    return "UNKNOWN";
  }
  if (blockers.length > 0) {
    return "BLOCKED";
  }
  return "READY";
}

/**
 * Same as {@link computeHandoverReadiness} but uses a pre-fetched summary (avoids duplicate aggregate queries).
 */
export async function computeHandoverReadinessFromSummary(
  supabase: SupabaseClient,
  projectId: string,
  tenantId: string,
  summary: ProjectSummary
): Promise<HandoverReadinessResult> {
  const checkedAt = new Date().toISOString();
  const base = `/dashboard/projects/${projectId}`;
  const blockers: HandoverBlocker[] = [];
  const unavailableSources = summary.unavailableSources ?? [];

  // T01 residual: summary aggregate failures must not look like zero blockers.
  if (unavailableSources.includes("milestones")) {
    blockers.push(
      unavailableBlocker(
        "milestones_status_unavailable",
        "Milestone status unavailable",
        "Could not verify milestones; handover cannot proceed until the source is available.",
        `${base}?tab=schedule`
      )
    );
  } else if (summary.overdueMilestonesCount > 0) {
    blockers.push({
      code: "overdue_milestones",
      severity: "blocking",
      title: "Overdue milestones",
      detail: "Active milestones are past their target date.",
      count: summary.overdueMilestonesCount,
      href: `${base}?tab=schedule`,
    });
  }

  if (unavailableSources.includes("open_issues")) {
    blockers.push(
      unavailableBlocker(
        "open_issues_status_unavailable",
        "Open issues unavailable",
        "Could not verify project issues; handover cannot proceed until the source is available.",
        `${base}?tab=issues`
      )
    );
  } else if (summary.openIssuesCount > 0) {
    blockers.push({
      code: "open_issues",
      severity: "blocking",
      title: "Open issues",
      detail: "Project issues are not closed.",
      count: summary.openIssuesCount,
      href: `${base}?tab=issues`,
    });
  }

  if (unavailableSources.includes("pending_reports")) {
    blockers.push(
      unavailableBlocker(
        "pending_reports_status_unavailable",
        "Pending reports unavailable",
        "Could not verify field reports awaiting review; handover cannot proceed until the source is available.",
        "/dashboard/approvals"
      )
    );
  } else if (summary.pendingReportApprovalsCount > 0) {
    blockers.push({
      code: "pending_report_approvals",
      severity: "blocking",
      title: "Reports awaiting review",
      detail: "Submitted field reports need manager review.",
      count: summary.pendingReportApprovalsCount,
      href: "/dashboard/approvals",
    });
  }

  const [docsRes, coRes, discRes, reqRes] = await Promise.all([
    supabase
      .from("project_documents")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId)
      .eq("tenant_id", tenantId)
      .in("status", [...BLOCKING_DOCUMENT_STATUSES]) as PromiseLike<HeadCountResult>,
    supabase
      .from("project_change_orders")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId)
      .eq("tenant_id", tenantId)
      .in("status", [...BLOCKING_CHANGE_ORDER_STATUSES]) as PromiseLike<HeadCountResult>,
    supabase
      .from("project_stakeholder_discussions")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId)
      .eq("tenant_id", tenantId)
      .in("status", [...OPEN_DISCUSSION_STATUSES]) as PromiseLike<HeadCountResult>,
    supabase
      .from("project_client_requests")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId)
      .eq("tenant_id", tenantId)
      .eq("status", "open")
      .eq("action_mode", "action_required") as PromiseLike<HeadCountResult>,
  ]);

  if (docsRes.error) {
    blockers.push(
      unavailableBlocker(
        "documents_status_unavailable",
        "Document status unavailable",
        "Could not verify document readiness; handover cannot proceed until the source is available.",
        `${base}?tab=documents`
      )
    );
  } else {
    const nDoc = docsRes.count ?? 0;
    if (nDoc > 0) {
      blockers.push({
        code: "documents_not_final",
        severity: "blocking",
        title: "Documents not finalized",
        detail: "Some documents are not approved or archived.",
        count: nDoc,
        href: `${base}?tab=documents`,
      });
    }
  }

  if (coRes.error) {
    blockers.push(
      unavailableBlocker(
        "change_orders_status_unavailable",
        "Change order status unavailable",
        "Could not verify change orders; handover cannot proceed until the source is available.",
        base
      )
    );
  } else {
    const nCo = coRes.count ?? 0;
    if (nCo > 0) {
      blockers.push({
        code: "open_change_orders",
        severity: "blocking",
        title: "Open change orders",
        detail: "Change orders are still open or not implemented.",
        count: nCo,
        href: base,
      });
    }
  }

  if (discRes.error) {
    blockers.push(
      unavailableBlocker(
        "discussions_status_unavailable",
        "Discussion status unavailable",
        "Could not verify stakeholder discussions; handover cannot proceed until the source is available.",
        `${base}/client/discussions`
      )
    );
  } else {
    const nDisc = discRes.count ?? 0;
    if (nDisc > 0) {
      blockers.push({
        code: "open_discussions",
        severity: "blocking",
        title: "Open stakeholder discussions",
        detail: "Structured discussions are still active.",
        count: nDisc,
        href: `${base}/client/discussions`,
      });
    }
  }

  if (reqRes.error) {
    blockers.push(
      unavailableBlocker(
        "client_requests_status_unavailable",
        "Client request status unavailable",
        "Could not verify client requests; handover cannot proceed until the source is available.",
        `${base}/client`
      )
    );
  } else {
    const nReq = reqRes.count ?? 0;
    if (nReq > 0) {
      blockers.push({
        code: "pending_client_requests",
        severity: "blocking",
        title: "Pending client requests",
        detail: "The client still has open requests that require action.",
        count: nReq,
        href: `${base}/client`,
      });
    }
  }

  const blockingDefects = await defectRepo.countBlockingOpen(supabase, projectId, tenantId);
  if (blockingDefects === null) {
    blockers.push(
      unavailableBlocker(
        "blocking_punch_defects_unavailable",
        "Blocking punch list unavailable",
        "Could not verify open blocking defects; handover cannot proceed until the source is available.",
        `${base}?tab=defects`
      )
    );
  } else if (blockingDefects > 0) {
    blockers.push({
      code: "blocking_punch_defects",
      severity: "blocking",
      title: "Blocking punch list items",
      detail: "Open defects marked as blocking handover must be cleared or reclassified.",
      count: blockingDefects,
      href: `${base}?tab=defects`,
    });
  }

  // T17/T15: required protocols — never-created, not accepted, or revoked after prior acceptance.
  for (const protocol of PROJECT_HANDOVER_APPLICABLE_PROTOCOLS) {
    const [totalRes, acceptedRes, docsForEvents] = await Promise.all([
      supabase
        .from("project_documents")
        .select("id", { count: "exact", head: true })
        .eq("project_id", projectId)
        .eq("tenant_id", tenantId)
        .eq("type", protocol.documentType) as PromiseLike<HeadCountResult>,
      supabase
        .from("project_documents")
        .select("id", { count: "exact", head: true })
        .eq("project_id", projectId)
        .eq("tenant_id", tenantId)
        .eq("type", protocol.documentType)
        .in("status", [...protocol.acceptingStatuses]) as PromiseLike<HeadCountResult>,
      supabase
        .from("project_documents")
        .select("id")
        .eq("project_id", projectId)
        .eq("tenant_id", tenantId)
        .eq("type", protocol.documentType) as PromiseLike<{
        data: { id: string }[] | null;
        error: { message?: string } | null;
      }>,
    ]);

    const total = totalRes.error ? null : (totalRes.count ?? 0);
    const accepted = acceptedRes.error ? null : (acceptedRes.count ?? 0);

    let priorAcceptanceEvents: number | null = 0;
    if (docsForEvents.error) {
      priorAcceptanceEvents = null;
    } else {
      const ids = (docsForEvents.data ?? []).map((r) => r.id).filter(Boolean);
      if (ids.length === 0) {
        priorAcceptanceEvents = 0;
      } else {
        const priorRes = (await supabase
          .from("project_document_events")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId)
          .eq("event_type", "approved")
          .in("document_id", ids)) as HeadCountResult;
        priorAcceptanceEvents = priorRes.error ? null : (priorRes.count ?? 0);
      }
    }

    blockers.push(
      ...blockersForApplicableProtocol(
        protocol,
        { total, accepted, priorAcceptanceEvents },
        `${base}?tab=documents`
      )
    );
  }

  // T09: physical finish is computed separately from handover authorization.
  const summaryPhysicalKnown =
    !unavailableSources.includes("milestones") &&
    !unavailableSources.includes("open_issues") &&
    !unavailableSources.includes("pending_reports");
  const physicalReady =
    summaryPhysicalKnown &&
    summary.overdueMilestonesCount === 0 &&
    summary.openIssuesCount === 0 &&
    summary.pendingReportApprovalsCount === 0 &&
    blockingDefects !== null &&
    blockingDefects === 0;

  const outcome = resolveOutcome(blockers);
  return {
    ready: outcome === "READY",
    blockers,
    outcome,
    checkedAt,
    physicalReady,
    fingerprint: handoverReadinessFingerprint({ outcome, physicalReady, blockers }),
  };
}

/**
 * Compute blockers for project-level handover. All checks are tenant/project scoped via RLS.
 */
export async function computeHandoverReadiness(
  supabase: SupabaseClient,
  projectId: string,
  tenantId: string
): Promise<HandoverReadinessResult> {
  const summary = await getProjectSummary(supabase, projectId, tenantId);
  return computeHandoverReadinessFromSummary(supabase, projectId, tenantId, summary);
}
