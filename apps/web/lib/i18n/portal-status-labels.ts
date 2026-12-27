export type PortalStatusGroup =
  | "document"
  | "clientRequest"
  | "changeOrder"
  | "discussion"
  | "defect"
  | "serviceRequest"
  | "milestone"
  | "handover"
  | "issue"
  | "customerEstimate"
  | "report"
  | "task"
  | "job"
  | "ai"
  | "push"
  | "upload"
  | "membership"
  | "stakeholder";

type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

/**
 * Localized status for dashboard / portal UI. Keys live in messages `portalStatus` as `{group}_{rawStatus}`.
 */
export function formatPortalStatus(raw: string, group: PortalStatusGroup, t: Translate): string {
  const key = `${group}_${raw}`;
  const label = t(key);
  const missing = label === key || label === `portalStatus.${key}`;
  if (missing) return raw.replace(/_/g, " ");
  return label;
}

const CHANGE_ORDER_KINDS = [
  "owner_variation",
  "manager_proposed",
  "document_linked",
  "decision_derived",
  "other",
] as const;

export function formatChangeOrderKind(raw: string, tDetail: Translate): string {
  if (!(CHANGE_ORDER_KINDS as readonly string[]).includes(raw)) return raw.replace(/_/g, " ");
  const key = `changeOrderKind_${raw}`;
  const label = tDetail(key);
  const missing = label === key || label === `dashboardDetail.${key}`;
  if (missing) return raw.replace(/_/g, " ");
  return label;
}

export function formatScheduleImpactLevel(raw: string, tDetail: Translate): string {
  switch (raw) {
    case "none":
      return tDetail("noChange");
    case "minor_shift":
      return tDetail("minorShift");
    case "deadline_shift":
      return tDetail("deadlineShift");
    case "major_shift":
      return tDetail("majorShift");
    default:
      return raw.replace(/_/g, " ");
  }
}
