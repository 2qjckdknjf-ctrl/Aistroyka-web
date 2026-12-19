import { describe, expect, it } from "vitest";
import { portfolioSummaryCopyInput } from "./portfolio-summary-copy";
import type { PortfolioResult } from "./portfolio";

const baseProject = {
  projectId: "p1",
  projectName: "One",
  healthScore: 90,
  healthClassification: "Healthy" as const,
  strategicRiskIndex: 10,
  delayProbabilityHigh: false,
  slowdownTrend: false,
  portfolioOutlier: false,
};

describe("portfolioSummaryCopyInput", () => {
  it("marks an empty portfolio", () => {
    const input = portfolioSummaryCopyInput({
      distribution: {
        percentHealthy: 0,
        percentModerate: 0,
        percentUnstable: 0,
        percentCritical: 0,
      },
      rankedProjects: [],
    });
    expect(input.empty).toBe(true);
  });

  it("counts critical and slowdown projects from ranked rows", () => {
    const portfolio: Pick<PortfolioResult, "distribution" | "rankedProjects"> = {
      distribution: {
        percentHealthy: 50,
        percentModerate: 0,
        percentUnstable: 0,
        percentCritical: 50,
      },
      rankedProjects: [
        baseProject,
        {
          ...baseProject,
          projectId: "p2",
          healthClassification: "Critical",
          slowdownTrend: true,
        },
      ],
    };
    expect(portfolioSummaryCopyInput(portfolio)).toEqual({
      empty: false,
      healthy: "50",
      moderate: "0",
      unstable: "0",
      critical: "50",
      criticalCount: 1,
      slowdownCount: 1,
    });
  });
});
