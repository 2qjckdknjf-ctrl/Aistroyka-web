/**
 * Alert drill-down — honest linkage model.
 *
 * Schema (`public.alerts`) has no resource_type/resource_id → no entity-linked URLs.
 * - context_routed: known type → best operational screen + anchored list link
 * - list_anchor_only: unknown type → only safe destination is full list row (no fake project URL)
 */

export type AlertLinkage = "context_routed" | "list_anchor_only";

export interface AlertDestination {
  linkage: AlertLinkage;
  alertType: string;
  /** Best screen to investigate (null = no dedicated screen for this type) */
  contextHref: string | null;
  contextLabelKey: string | null;
  /** Always valid: same tenant, same row */
  anchoredListHref: string;
  anchoredListLabelKey: string;
  /** Shown under CTAs when linkage is list-only */
  honestyNoteKey: string | null;
}

const ANCHORED = (id: string) => `/dashboard/alerts#alert-${id}`;

export function getAlertDestinations(alertId: string, type: string): AlertDestination {
  const anchoredListHref = ANCHORED(alertId);
  const anchoredListLabelKey = "alertHighlightOnList";

  const base = (
    linkage: AlertLinkage,
    contextHref: string | null,
    contextLabelKey: string | null,
    honestyNoteKey: string | null,
  ): AlertDestination => ({
    linkage,
    alertType: type,
    contextHref,
    contextLabelKey,
    anchoredListHref,
    anchoredListLabelKey,
    honestyNoteKey,
  });

  switch (type) {
    case "ai_budget_exceeded":
    case "ai_budget_soft_exceeded":
    case "job_fail_spike":
      return base("context_routed", "/dashboard/ai", "alertContextAiJobs", null);
    case "slo_breach":
      return base("context_routed", "/dashboard", "alertContextDashboard", null);
    case "quota_spike":
      return base("context_routed", "/dashboard", "alertContextDashboardUsage", null);
    default:
      return base("list_anchor_only", null, null, "alertHonestyListOnly");
  }
}
