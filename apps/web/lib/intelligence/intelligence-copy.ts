import type { HealthClassification } from "./healthScore";

export type IntelligenceCopyTranslator = (
  key: string,
  values?: Record<string, string | number>
) => string;

const HEALTH_LABELS = ["healthy", "moderate", "unstable", "critical"] as const;
type HealthLabel = (typeof HEALTH_LABELS)[number];

function isHealthLabel(value: string): value is HealthLabel {
  return (HEALTH_LABELS as readonly string[]).includes(value);
}

export function localizeHealthLabel(
  label: string,
  tHealth: IntelligenceCopyTranslator
): string {
  const normalized = label.trim().toLowerCase();
  if (isHealthLabel(normalized)) return tHealth(normalized);
  return label;
}

export function localizeHealthClassification(
  classification: HealthClassification,
  tHealth: IntelligenceCopyTranslator
): string {
  switch (classification) {
    case "Healthy":
      return tHealth("healthy");
    case "Moderate":
      return tHealth("moderate");
    case "Unstable":
      return tHealth("unstable");
    case "Critical":
      return tHealth("critical");
    default: {
      const _exhaustive: never = classification;
      return _exhaustive;
    }
  }
}

export function localizeStrategicClassification(
  classification: "Stable" | "Watch" | "Critical",
  tDetail: IntelligenceCopyTranslator
): string {
  switch (classification) {
    case "Stable":
      return tDetail("intelStrategicStable");
    case "Watch":
      return tDetail("intelStrategicWatch");
    case "Critical":
      return tDetail("intelStrategicCritical");
    default: {
      const _exhaustive: never = classification;
      return _exhaustive;
    }
  }
}

export function localizeConfidence(
  value: string,
  tRisk: IntelligenceCopyTranslator
): string {
  if (value === "high" || value === "medium" || value === "low") return tRisk(value);
  return value;
}

export function localizeDataSufficiency(
  value: string,
  tDetail: IntelligenceCopyTranslator
): string {
  if (value === "sufficient") return tDetail("intelDataSufficient");
  if (value === "partial") return tDetail("intelDataPartial");
  if (value === "insufficient") return tDetail("intelDataInsufficient");
  return value;
}

function localizeCountPhrase(
  text: string,
  pattern: RegExp,
  key: string,
  tDetail: IntelligenceCopyTranslator
): string | null {
  const match = text.match(pattern);
  if (!match) return null;
  return tDetail(key, { count: Number(match[1]) });
}

export function localizeGeneratedIntelligenceText(
  text: string,
  tDetail: IntelligenceCopyTranslator
): string {
  const trimmed = text.trim();
  if (!trimmed) return text;

  const overdue = localizeCountPhrase(
    trimmed,
    /^(\d+) overdue task\(s\)$/,
    "intelOverdueTasks",
    tDetail
  );
  if (overdue) return overdue;

  if (trimmed === "No recent reports") return tDetail("intelNoRecentReports");
  if (trimmed === "Overdue tasks") return tDetail("intelOverdueTasksDelay");
  if (trimmed === "No workers or tasks; score is based on minimal data.") {
    return tDetail("intelDisclaimerMinimalScore");
  }
  if (trimmed === "No workers or tasks in project; summary is minimal.") {
    return tDetail("intelDisclaimerNoWorkersTasks");
  }
  if (trimmed === "Limited report or task data; some insights may be incomplete.") {
    return tDetail("intelDisclaimerLimitedData");
  }
  if (trimmed === "Blocked task (inferred)") return tDetail("intelRiskBlockedTask");
  if (trimmed === "Overdue task") return tDetail("intelRiskOverdueTask");
  if (trimmed === "Missing recent reports") return tDetail("intelRiskMissingReports");
  if (trimmed === "Missing photo evidence") return tDetail("intelRiskMissingEvidence");
  if (trimmed === "Reports without media") return tDetail("intelRiskReportsWithoutMedia");
  if (trimmed === "Schedule pressure (inferred)") return tDetail("intelRiskSchedulePressure");
  if (trimmed === "Overdue milestone") return tDetail("intelRiskOverdueMilestone");
  if (trimmed === "Project over budget") return tDetail("intelRiskOverBudget");
  if (trimmed === "Budget pressure") return tDetail("intelRiskBudgetPressure");
  if (trimmed === "Cost item overrun") return tDetail("intelRiskCostItemOverrun");
  if (trimmed === "Review high-priority risks") return tDetail("intelReviewHighPriorityRisks");
  if (trimmed === "Review project budget") return tDetail("intelRecReviewBudget");
  if (trimmed === "Project is over budget. Review cost items and planned vs actual.") {
    return tDetail("intelRecReviewBudgetDesc");
  }
  if (trimmed === "Review pending documents") return tDetail("intelRecPendingDocuments");
  if (trimmed === "Review pending reports") return tDetail("intelRecPendingReports");
  if (trimmed === "Resolve blockers") return tDetail("intelRecResolveBlockers");
  if (trimmed === "Improve reporting") return tDetail("intelRecImproveReporting");
  if (trimmed === "No recent activity signals") return tDetail("intelNoRecentActivity");
  if (trimmed === "No risk signals in view") return tDetail("intelNoRiskSignalsInView");
  if (trimmed === "No evidence gaps detected") return tDetail("intelNoEvidenceGapsDetected");
  if (trimmed === "No urgent items") return tDetail("intelNoUrgentItems");
  if (trimmed === "No progress + overdue") return tDetail("intelFactorNoProgressOverdue");
  if (trimmed === "Workers present but no reports in draft/submitted") {
    return tDetail("intelFactorNoReportsExplain");
  }
  if (trimmed === "Tasks exist, none completed, and some overdue") {
    return tDetail("intelFactorNoProgressExplain");
  }
  if (trimmed === "Figures reflect current project data; treat as operational input.") {
    return tDetail("intelTrustHigh");
  }
  if (
    trimmed ===
    "Enough activity is recorded, but the health model is less certain — validate important decisions on site."
  ) {
    return tDetail("intelTrustMediumLowConfidence");
  }
  if (
    trimmed ===
    "Some inputs are thin or uneven — this is a data-coverage gap, not a product outage. Verify critical calls on the ground."
  ) {
    return tDetail("intelTrustMediumThin");
  }
  if (
    trimmed ===
    "Very limited activity in the system — scores and summaries are directional only. Add tasks, reports, and evidence to improve reliability."
  ) {
    return tDetail("intelTrustLow");
  }
  if (trimmed === "Few workers, tasks, or reports are recorded for this project.") {
    return tDetail("intelWhyInsufficient");
  }
  if (trimmed === "Reports or evidence are missing in some areas; not every risk is equally visible.") {
    return tDetail("intelWhyPartial");
  }
  if (trimmed === "Health model confidence is low — cross-check with site reality.") {
    return tDetail("intelWhyLowConfidence");
  }
  if (trimmed === "Blockers") return tDetail("intelInsightBlockers");
  if (trimmed === "Address blockers to improve project health") {
    return tDetail("intelAddressBlockersToImprove");
  }
  if (trimmed === "No report days in range") return tDetail("intelNoReportDaysInRange");
  if (trimmed === "Request report submission for days without coverage.") {
    return tDetail("intelRequestReportsCoverage");
  }
  if (trimmed === "Request report submission for missing days.") {
    return tDetail("intelRequestReportsMissingDays");
  }
  if (trimmed === "Review and reschedule or complete overdue task.") {
    return tDetail("intelReviewOverdueTask");
  }
  if (trimmed === "Unblock: request report or reassign task.") {
    return tDetail("intelUnblockTask");
  }
  if (trimmed === "Request additional photo evidence for affected tasks.") {
    return tDetail("intelRequestPhotoEvidenceTasks");
  }
  if (trimmed === "Request additional photo evidence for this task.") {
    return tDetail("intelRequestPhotoEvidenceTask");
  }
  if (trimmed === "Request media for reports linked to tasks.") {
    return tDetail("intelRequestReportMedia");
  }
  if (trimmed === "Review overdue tasks and reschedule or complete.") {
    return tDetail("intelReviewOverdueTasks");
  }
  if (trimmed === "Review milestone and linked tasks; reschedule or complete.") {
    return tDetail("intelReviewMilestone");
  }
  if (trimmed === "Review budget and costs; adjust plan or scope.") {
    return tDetail("intelReviewBudgetCosts");
  }
  if (trimmed === "Monitor spend and review cost items approaching or over plan.") {
    return tDetail("intelMonitorSpend");
  }
  if (trimmed === "Review and mitigate high-priority risk.") {
    return tDetail("intelMitigateHighRisk");
  }
  if (trimmed === "Monitor and address when feasible.") {
    return tDetail("intelMonitorWhenFeasible");
  }
  if (trimmed === "Request before/after photos with correct purpose (report_before, report_after) when uploading.") {
    return tDetail("intelRequestBeforeAfter");
  }
  if (trimmed === "Request fresh photo evidence for recent project activity.") {
    return tDetail("intelRequestFreshEvidence");
  }
  if (trimmed === "Task past due date") return tDetail("intelFactorTaskPastDue");
  if (trimmed === "Overdue, in progress, no recent report (inferred)") {
    return tDetail("intelFactorBlockedInferred");
  }
  if (trimmed === "Multiple days without report") return tDetail("intelFactorMultipleDaysNoReport");
  if (trimmed === "Incomplete photo evidence") return tDetail("intelFactorIncompletePhotos");
  if (trimmed === "Report linked to task but no media") return tDetail("intelFactorReportNoMedia");
  if (trimmed === "Overdue concentration (inferred)") return tDetail("intelFactorOverdueConcentration");
  if (trimmed === "Milestone past target date or at risk") return tDetail("intelFactorMilestoneAtRisk");
  if (trimmed === "Actual cost exceeds planned budget") return tDetail("intelFactorOverBudget");
  if (trimmed === "Budget pressure or cost item overrun") return tDetail("intelFactorCostPressure");
  if (trimmed === "Evidence older than 14 days") return tDetail("intelFactorEvidenceStale");
  if (trimmed === "Project has recent activity") return tDetail("intelFactorRecentActivity");
  if (trimmed === "missing") return tDetail("intelReportTypeMissing");
  if (trimmed === "submitted") return tDetail("intelReportTypeSubmitted");

  const daysWithoutReport = localizeCountPhrase(
    trimmed,
    /^(\d+) days without report$/,
    "intelDescDaysWithoutReport",
    tDetail
  );
  if (daysWithoutReport) return daysWithoutReport;
  const daysWithoutReportAlt = localizeCountPhrase(
    trimmed,
    /^(\d+) day\(s\) without report$/,
    "intelDescDaysWithoutReport",
    tDetail
  );
  if (daysWithoutReportAlt) return daysWithoutReportAlt;

  const incompleteEvidence = localizeCountPhrase(
    trimmed,
    /^(\d+) task\(s\) with incomplete evidence$/,
    "intelDescIncompleteEvidence",
    tDetail
  );
  if (incompleteEvidence) return incompleteEvidence;

  const reportsNoPhotos = localizeCountPhrase(
    trimmed,
    /^(\d+) report\(s\) linked to task but have no photos$/,
    "intelDescReportsNoPhotos",
    tDetail
  );
  if (reportsNoPhotos) return reportsNoPhotos;

  const pendingDocuments = localizeCountPhrase(
    trimmed,
    /^(\d+) document\(s\) awaiting approval$/,
    "intelRecPendingDocumentsDesc",
    tDetail
  );
  if (pendingDocuments) return pendingDocuments;

  const pendingReports = localizeCountPhrase(
    trimmed,
    /^(\d+) report\(s\) awaiting approval$/,
    "intelRecPendingReportsDesc",
    tDetail
  );
  if (pendingReports) return pendingReports;

  const highRisks = localizeCountPhrase(
    trimmed,
    /^Review (\d+) high-priority risk\(s\)$/,
    "intelReviewHighPriorityRisksCount",
    tDetail
  );
  if (highRisks) return highRisks;

  const reportsSubmitted = localizeCountPhrase(
    trimmed,
    /^(\d+) report\(s\) submitted in last 7 days$/,
    "intelReportsSubmitted7d",
    tDetail
  );
  if (reportsSubmitted) return reportsSubmitted;

  const tasksCompleted = localizeCountPhrase(
    trimmed,
    /^(\d+) task\(s\) completed$/,
    "intelTasksCompleted",
    tDetail
  );
  if (tasksCompleted) return tasksCompleted;

  const analyses = localizeCountPhrase(
    trimmed,
    /^(\d+) AI analysis\(es\) on media$/,
    "intelAnalysesOnMedia",
    tDetail
  );
  if (analyses) return analyses;

  const highSignals = trimmed.match(
    /^Risk radar shows (\d+) high-severity signal\(s\) in the current window\.$/
  );
  if (highSignals) {
    return tDetail("intelWhyHighRisks", { count: Number(highSignals[1]) });
  }

  const factors = trimmed.match(/^Health score is pulled down mainly by: (.+)\.$/);
  if (factors) {
    const localizedFactors = factors[1]
      .split(", ")
      .map((factor) => localizeGeneratedIntelligenceText(factor, tDetail))
      .join(", ");
    return tDetail("intelWhyHealthFactors", { factors: localizedFactors });
  }

  const overdueExplain = trimmed.match(
    /^(\d+) overdue task\(s\) × (\d+) each, cap (\d+)$/
  );
  if (overdueExplain) {
    return tDetail("intelFactorOverdueExplain", {
      count: Number(overdueExplain[1]),
      each: Number(overdueExplain[2]),
      cap: Number(overdueExplain[3]),
    });
  }

  const spent = trimmed.match(/^Spent (\d+)% of planned budget$/);
  if (spent) return tDetail("intelDescSpentPercent", { percent: spent[1] });

  const overBudget = trimmed.match(
    /^Actual \((.+)\) exceeds planned \((.+)\)$/
  );
  if (overBudget) {
    return tDetail("intelDescOverBudget", {
      actual: overBudget[1],
      planned: overBudget[2],
    });
  }

  const costItem = trimmed.match(/^"(.+)": actual (.+) > planned (.+)$/);
  if (costItem) {
    return tDetail("intelDescCostItemOverrun", {
      title: costItem[1],
      actual: costItem[2],
      planned: costItem[3],
    });
  }

  const noReportFor = trimmed.match(/^No report submitted for (.+)$/);
  if (noReportFor) return tDetail("intelNoReportSubmittedFor", { date: noReportFor[1] });
  const reportSubmittedFor = trimmed.match(/^Report submitted for (.+)$/);
  if (reportSubmittedFor) return tDetail("intelReportSubmittedFor", { date: reportSubmittedFor[1] });

  const expectedReports = trimmed.match(/^Expected daily reports for: (.+)\.$/);
  if (expectedReports) {
    return tDetail("intelExpectedDailyReports", {
      days: expectedReports[1]
        .split(", ")
        .map((part) => localizeGeneratedIntelligenceText(part, tDetail))
        .join(", "),
    });
  }

  const missingReports = localizeCountPhrase(
    trimmed,
    /^(\d+) missing report\(s\) in last 7 days$/,
    "intelMissingReports7d",
    tDetail
  );
  if (missingReports) return missingReports;

  const photoGap = trimmed.match(
    /^Task requires (.+) photo\(s\); (\d+) provided\. Gap: (.+)\.$/
  );
  if (photoGap) {
    return tDetail("intelTaskPhotoGap", {
      required: photoGap[1],
      actual: photoGap[2],
      gap: photoGap[3],
    });
  }

  if (trimmed.startsWith("Stale evidence: ")) {
    return tDetail("intelStaleEvidence", {
      detail: localizeGeneratedIntelligenceText(trimmed.slice("Stale evidence: ".length), tDetail),
    });
  }
  if (trimmed.startsWith("Incomplete evidence: ")) {
    return tDetail("intelIncompleteEvidence", {
      detail: localizeGeneratedIntelligenceText(trimmed.slice("Incomplete evidence: ".length), tDetail),
    });
  }
  if (trimmed.startsWith("Before/after evidence gap: ")) {
    return tDetail("intelBeforeAfterGap", {
      detail: localizeGeneratedIntelligenceText(trimmed.slice("Before/after evidence gap: ".length), tDetail),
    });
  }

  const required = trimmed.match(/^Required: (.+)$/);
  if (required) return tDetail("intelRequiredValue", { value: required[1] });
  const actual = trimmed.match(/^Actual: (.+)$/);
  if (actual) return tDetail("intelActualValue", { value: actual[1] });

  if (trimmed.startsWith("Address blockers: ")) {
    return tDetail("intelAddressBlockers", {
      blockers: trimmed
        .slice("Address blockers: ".length)
        .split("; ")
        .map((part) => localizeGeneratedIntelligenceText(part, tDetail))
        .join("; "),
    });
  }
  if (trimmed.startsWith("Improve data: ")) {
    return tDetail("intelImproveData", {
      items: trimmed
        .slice("Improve data: ".length)
        .split("; ")
        .map((part) => localizeGeneratedIntelligenceText(part, tDetail))
        .join("; "),
    });
  }

  if (trimmed.includes(". ") || trimmed.includes("; ")) {
    const separator = trimmed.includes("; ") ? "; " : ". ";
    const parts = trimmed.split(separator);
    if (parts.length > 1) {
      const localized = parts.map((part) => localizeGeneratedIntelligenceText(part, tDetail));
      if (localized.some((part, index) => part !== parts[index])) {
        return localized.join(separator);
      }
    }
  }

  return text;
}

export function localizeExecutiveHeadline(
  headline: string,
  healthLabel: string,
  tDetail: IntelligenceCopyTranslator,
  tHealth: IntelligenceCopyTranslator
): string {
  if (/^Project health: /i.test(headline) || healthLabel) {
    return tDetail("intelHealthHeadline", {
      label: localizeHealthLabel(healthLabel || headline.replace(/^Project health:\s*/i, ""), tHealth),
    });
  }
  return headline;
}

export function localizeExecutiveSummary(
  summary: string,
  tDetail: IntelligenceCopyTranslator
): string {
  const blockers = summary.match(/^Blockers: (.+)\. (\d+) risk\(s\) to review\.$/);
  if (blockers) {
    return tDetail("intelBlockersSummary", {
      blockers: blockers[1]
        .split(". ")
        .map((part) => localizeGeneratedIntelligenceText(part, tDetail))
        .join(". "),
      count: Number(blockers[2]),
    });
  }
  const clear = summary.match(/^No critical blockers\. (\d+) risk\(s\) in view\.$/);
  if (clear) {
    return tDetail("intelNoBlockersSummary", { count: Number(clear[1]) });
  }
  return localizeGeneratedIntelligenceText(summary, tDetail);
}

export function constructionHealthSummaryParts(input: {
  healthClassification: HealthClassification;
  riskLevel: number;
  delayProbabilityHigh: boolean;
  slowdownTrend: boolean;
}): { keys: string[]; values?: Record<string, string | number> }[] {
  const { healthClassification, riskLevel, delayProbabilityHigh, slowdownTrend } = input;
  switch (healthClassification) {
    case "Healthy":
      if (!slowdownTrend && !delayProbabilityHigh) {
        return [{ keys: ["healthSummaryStrong"] }];
      }
      if (slowdownTrend) return [{ keys: ["healthSummaryGoodSlowdown"] }];
      return [{ keys: ["healthSummaryGoodDelay"] }];
    case "Moderate": {
      const parts: { keys: string[] }[] = [{ keys: ["healthSummaryModerate"] }];
      if (riskLevel >= 50) parts.push({ keys: ["healthSummaryElevatedRisk"] });
      if (delayProbabilityHigh) parts.push({ keys: ["healthSummaryHighDelay"] });
      if (slowdownTrend) parts.push({ keys: ["healthSummarySlowing"] });
      if (parts.length === 1) parts.push({ keys: ["healthSummaryReviewTrends"] });
      return parts;
    }
    case "Unstable": {
      const parts: { keys: string[] }[] = [{ keys: ["healthSummaryUnstable"] }];
      if (delayProbabilityHigh) parts.push({ keys: ["healthSummaryHighDelay"] });
      if (slowdownTrend) parts.push({ keys: ["healthSummarySlowdownDetected"] });
      parts.push({ keys: ["healthSummaryActionRecommended"] });
      return parts;
    }
    case "Critical": {
      const parts: { keys: string[] }[] = [{ keys: ["healthSummaryCritical"] }];
      if (delayProbabilityHigh) parts.push({ keys: ["healthSummaryHighDelay"] });
      if (slowdownTrend) parts.push({ keys: ["healthSummaryProgressSlowdown"] });
      parts.push({ keys: ["healthSummaryUrgent"] });
      return parts;
    }
    default: {
      const _exhaustive: never = healthClassification;
      return _exhaustive;
    }
  }
}
