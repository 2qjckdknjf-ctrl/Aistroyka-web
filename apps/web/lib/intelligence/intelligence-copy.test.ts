import { describe, expect, it } from "vitest";
import {
  constructionHealthSummaryParts,
  localizeExecutiveHeadline,
  localizeExecutiveSummary,
  localizeGeneratedIntelligenceText,
  localizeHealthClassification,
  localizeHealthLabel,
} from "./intelligence-copy";

const tDetail = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${JSON.stringify(values)}` : key;
const tHealth = (key: string) => `health.${key}`;

describe("intelligence copy localization", () => {
  it("localizes known health labels and classifications", () => {
    expect(localizeHealthLabel("moderate", tHealth)).toBe("health.moderate");
    expect(localizeHealthClassification("Critical", tHealth)).toBe("health.critical");
    expect(localizeHealthLabel("custom", tHealth)).toBe("custom");
  });

  it("localizes generated blocker and risk phrases", () => {
    expect(localizeGeneratedIntelligenceText("2 overdue task(s)", tDetail)).toBe(
      'intelOverdueTasks:{"count":2}'
    );
    expect(localizeGeneratedIntelligenceText("No recent reports", tDetail)).toBe(
      "intelNoRecentReports"
    );
    expect(localizeGeneratedIntelligenceText("Overdue task", tDetail)).toBe(
      "intelRiskOverdueTask"
    );
    expect(localizeGeneratedIntelligenceText("Site-authored risk", tDetail)).toBe(
      "Site-authored risk"
    );
    expect(localizeGeneratedIntelligenceText("1 day(s) without report", tDetail)).toBe(
      'intelDescDaysWithoutReport:{"count":1}'
    );
    expect(
      localizeGeneratedIntelligenceText(
        "Expected daily reports for: No report days in range.",
        tDetail
      )
    ).toBe('intelExpectedDailyReports:{"days":"intelNoReportDaysInRange"}');
  });

  it("rebuilds executive headline and summary from known English templates", () => {
    expect(
      localizeExecutiveHeadline("Project health: moderate", "moderate", tDetail, tHealth)
    ).toBe('intelHealthHeadline:{"label":"health.moderate"}');
    expect(
      localizeExecutiveSummary("Blockers: 2 overdue task(s). 1 risk(s) to review.", tDetail)
    ).toBe('intelBlockersSummary:{"blockers":"intelOverdueTasks:{\\"count\\":2}","count":1}');
    expect(localizeExecutiveSummary("No critical blockers. 0 risk(s) in view.", tDetail)).toBe(
      'intelNoBlockersSummary:{"count":0}'
    );
  });

  it("selects construction-health summary keys from structured signals", () => {
    expect(
      constructionHealthSummaryParts({
        healthClassification: "Healthy",
        riskLevel: 10,
        delayProbabilityHigh: false,
        slowdownTrend: false,
      })
    ).toEqual([{ keys: ["healthSummaryStrong"] }]);
    expect(
      constructionHealthSummaryParts({
        healthClassification: "Critical",
        riskLevel: 80,
        delayProbabilityHigh: true,
        slowdownTrend: true,
      }).map((part) => part.keys[0])
    ).toEqual([
      "healthSummaryCritical",
      "healthSummaryHighDelay",
      "healthSummaryProgressSlowdown",
      "healthSummaryUrgent",
    ]);
  });
});
