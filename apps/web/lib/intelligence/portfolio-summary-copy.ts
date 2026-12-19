import type { PortfolioResult } from "./portfolio";

export interface PortfolioSummaryCopyInput {
  empty: boolean;
  healthy: string;
  moderate: string;
  unstable: string;
  critical: string;
  criticalCount: number;
  slowdownCount: number;
}

export function portfolioSummaryCopyInput(
  portfolio: Pick<PortfolioResult, "distribution" | "rankedProjects">
): PortfolioSummaryCopyInput {
  const ranked = portfolio.rankedProjects;
  return {
    empty: ranked.length === 0,
    healthy: portfolio.distribution.percentHealthy.toFixed(0),
    moderate: portfolio.distribution.percentModerate.toFixed(0),
    unstable: portfolio.distribution.percentUnstable.toFixed(0),
    critical: portfolio.distribution.percentCritical.toFixed(0),
    criticalCount: ranked.filter((p) => p.healthClassification === "Critical").length,
    slowdownCount: ranked.filter((p) => p.slowdownTrend).length,
  };
}
