import { portfolioReasonCell } from "@/components/canon/portfolio-reason-label";

type Translate = (key: string, values?: Record<string, string | number>) => string;

export function localizePortfolioState(state: string, tDetail: Translate): string {
  switch (state) {
    case "healthy":
      return tDetail("healthy");
    case "attention":
      return tDetail("attention");
    case "critical":
      return tDetail("critical");
    default:
      return state.replace(/_/g, " ");
  }
}

export function localizePortfolioCategory(category: string, tDetail: Translate): string {
  switch (category) {
    case "none":
      return "—";
    case "punch_list":
      return tDetail("portfolioCategoryPunchList");
    case "schedule":
      return tDetail("portfolioCategorySchedule");
    case "approvals":
      return tDetail("portfolioCategoryApprovals");
    case "budget":
      return tDetail("portfolioCategoryBudget");
    case "handover_pipeline":
      return tDetail("portfolioCategoryHandover");
    case "client_requests":
      return tDetail("portfolioCategoryClientRequests");
    case "change_orders":
      return tDetail("portfolioCategoryChangeOrders");
    case "discussions":
      return tDetail("portfolioCategoryDiscussions");
    case "aftercare":
      return tDetail("portfolioCategoryAftercare");
    case "issues":
      return tDetail("portfolioCategoryIssues");
    case "reports":
      return tDetail("portfolioCategoryReports");
    default:
      return category.replace(/_/g, " ");
  }
}

export function localizePortfolioPrimaryReason(
  reason: string | null | undefined,
  tCanon: Translate,
): string {
  return portfolioReasonCell(reason, (key) => tCanon(key)).text;
}

export function localizePortfolioSummaryLine(
  summaryLine: string,
  tDetail: Translate,
): string {
  const critical = summaryLine.match(
    /^(\d+) project\(s\) total · (\d+) critical · (\d+) need attention · (\d+) healthy \(within sampled set\)\.$/,
  );
  if (critical) {
    return tDetail("portfolioSummaryCritical", {
      total: Number(critical[1]),
      critical: Number(critical[2]),
      attention: Number(critical[3]),
      healthy: Number(critical[4]),
    });
  }
  const attention = summaryLine.match(
    /^(\d+) project\(s\) total · (\d+) need attention · (\d+) healthy\.$/,
  );
  if (attention) {
    return tDetail("portfolioSummaryAttention", {
      total: Number(attention[1]),
      attention: Number(attention[2]),
      healthy: Number(attention[3]),
    });
  }
  const healthy = summaryLine.match(
    /^(\d+) project\(s\) in sample · all healthy at this snapshot\.$/,
  );
  if (healthy) {
    return tDetail("portfolioSummaryHealthy", { total: Number(healthy[1]) });
  }
  return summaryLine;
}

export function localizePortfolioNarrative(narrative: string, tDetail: Translate): string {
  const critical = narrative.match(
    /^(\d+) project\(s\) in critical portfolio posture \(budget, defects, or severe schedule\/handover pressure\)\. Address these before expanding scope elsewhere\.$/,
  );
  if (critical) {
    return tDetail("portfolioNarrativeCritical", { count: Number(critical[1]) });
  }
  const attention = narrative.match(
    /^No critical projects in the current sample, but (\d+) project\(s\) need leadership follow-up \(approvals, client items, aftercare, or schedule\)\.$/,
  );
  if (attention) {
    return tDetail("portfolioNarrativeAttention", { count: Number(attention[1]) });
  }
  if (
    narrative ===
    "Sampled projects are in a stable posture. Continue routine reviews and monitor workload inbox."
  ) {
    return tDetail("portfolioNarrativeHealthy");
  }
  return narrative;
}

export function localizePortfolioExpectedAction(
  expectedAction: string,
  tDetail: Translate,
): string {
  if (
    expectedAction ===
    "Drill into critical and attention projects first; use distribution to allocate time."
  ) {
    return tDetail("portfolioExpectedAction");
  }
  return expectedAction;
}

export function localizePortfolioActionFocus(line: string, tDetail: Translate): string {
  const critical = line.match(
    /^Prioritize (\d+) critical project\(s\): clear dominant blockers per project row\.$/,
  );
  if (critical) {
    return tDetail("portfolioActionFocusCritical", { count: Number(critical[1]) });
  }
  const budget = line.match(
    /^(\d+) critical project\(s\) have budget pressure — align with cost tabs\.$/,
  );
  if (budget) {
    return tDetail("portfolioActionFocusBudget", { count: Number(budget[1]) });
  }
  const attention = line.match(
    /^Review (\d+) attention project\(s\) for decisions and client\/stakeholder follow-through\.$/,
  );
  if (attention) {
    return tDetail("portfolioActionFocusAttention", { count: Number(attention[1]) });
  }
  if (
    line ===
    "Keep weekly portfolio review cadence; no urgent cross-portfolio escalation from this snapshot."
  ) {
    return tDetail("portfolioActionFocusHealthy");
  }
  return line;
}
