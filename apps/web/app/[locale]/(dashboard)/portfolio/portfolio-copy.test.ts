import { describe, expect, it } from "vitest";
import {
  localizePortfolioActionFocus,
  localizePortfolioCategory,
  localizePortfolioNarrative,
  localizePortfolioPrimaryReason,
  localizePortfolioState,
  localizePortfolioSummaryLine,
} from "./portfolio-copy";

const tDetail = (key: string, values?: Record<string, string | number>) => {
  if (!values) return key;
  return `${key}:${JSON.stringify(values)}`;
};
const tCanon = (key: string) => `canon:${key}`;

describe("portfolio-copy", () => {
  it("localizes state, category, and primary reason", () => {
    expect(localizePortfolioState("critical", tDetail)).toBe("critical");
    expect(localizePortfolioCategory("punch_list", tDetail)).toBe(
      "portfolioCategoryPunchList",
    );
    expect(localizePortfolioCategory("none", tDetail)).toBe("—");
    expect(
      localizePortfolioPrimaryReason("Budget: actual exceeds planned.", tCanon),
    ).toBe("canon:portfolioReasonBudgetOver");
  });

  it("localizes generated review-pack copy and passes unknown lines through", () => {
    expect(
      localizePortfolioSummaryLine(
        "4 project(s) total · 1 critical · 2 need attention · 1 healthy (within sampled set).",
        tDetail,
      ),
    ).toBe(
      'portfolioSummaryCritical:{"total":4,"critical":1,"attention":2,"healthy":1}',
    );
    expect(
      localizePortfolioNarrative(
        "Sampled projects are in a stable posture. Continue routine reviews and monitor workload inbox.",
        tDetail,
      ),
    ).toBe("portfolioNarrativeHealthy");
    expect(
      localizePortfolioActionFocus(
        "Prioritize 2 critical project(s): clear dominant blockers per project row.",
        tDetail,
      ),
    ).toBe('portfolioActionFocusCritical:{"count":2}');
    expect(localizePortfolioActionFocus("Custom action", tDetail)).toBe("Custom action");
  });
});
