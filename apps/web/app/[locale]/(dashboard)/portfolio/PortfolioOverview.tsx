"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import type { PortfolioResult } from "@/lib/intelligence/portfolio";
import { portfolioSummaryCopyInput } from "@/lib/intelligence/portfolio-summary-copy";

function classificationClass(c: string): string {
  return c === "Healthy"
    ? "text-aistroyka-success"
    : c === "Moderate"
      ? "text-aistroyka-info"
      : c === "Unstable"
        ? "text-aistroyka-warning"
        : "text-aistroyka-error";
}

export function PortfolioOverview({
  portfolio,
}: {
  portfolio: PortfolioResult;
}) {
  const t = useTranslations("portfolioPage");
  const { distribution, rankedProjects } = portfolio;
  const summaryCopy = portfolioSummaryCopyInput(portfolio);
  const summaryParts = summaryCopy.empty
    ? [t("emptySubtitle")]
    : [
        t("summaryDistribution", {
          healthy: summaryCopy.healthy,
          moderate: summaryCopy.moderate,
          unstable: summaryCopy.unstable,
          critical: summaryCopy.critical,
          healthyLabel: t("healthy"),
          moderateLabel: t("moderate"),
          unstableLabel: t("unstable"),
          criticalLabel: t("critical"),
        }),
        summaryCopy.criticalCount > 0
          ? t("summaryCritical", { count: summaryCopy.criticalCount })
          : null,
        summaryCopy.slowdownCount > 0
          ? t("summarySlowdown", { count: summaryCopy.slowdownCount })
          : null,
        summaryCopy.criticalCount === 0 && summaryCopy.slowdownCount === 0
          ? t("summaryClear")
          : null,
      ].filter((part): part is string => Boolean(part));
  const classificationLabel = (value: PortfolioResult["rankedProjects"][number]["healthClassification"]) => {
    switch (value) {
      case "Healthy":
        return t("healthy");
      case "Moderate":
        return t("moderate");
      case "Unstable":
        return t("unstable");
      case "Critical":
        return t("critical");
      default: {
        const _exhaustive: never = value;
        return _exhaustive;
      }
    }
  };

  return (
    <div className="space-y-6">
      <section className="card text-sm">
        <h2 className="font-semibold text-aistroyka-text-primary">{t("overviewTitle")}</h2>
        <div className="mt-3">
          <span className="text-aistroyka-text-tertiary">{t("distribution")}</span>
          <ul className="mt-1 list-inside list-disc text-aistroyka-text-primary">
            <li>{t("healthy")}: {distribution.percentHealthy.toFixed(0)}%</li>
            <li>{t("moderate")}: {distribution.percentModerate.toFixed(0)}%</li>
            <li>{t("unstable")}: {distribution.percentUnstable.toFixed(0)}%</li>
            <li>{t("critical")}: {distribution.percentCritical.toFixed(0)}%</li>
          </ul>
        </div>
        <p className="mt-3 text-aistroyka-text-primary leading-relaxed">{summaryParts.join(" ")}</p>
      </section>

      <section className="card text-sm">
        <h2 className="font-semibold text-aistroyka-text-primary">{t("rankedProjectsTitle")}</h2>
        <p className="mt-1 text-xs text-aistroyka-text-tertiary">
          {t("rankedProjectsHint")}
        </p>
        {rankedProjects.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {rankedProjects.map((p) => (
              <li key={p.projectId} className="flex flex-wrap items-center gap-2 rounded-card border border-aistroyka-border-subtle bg-aistroyka-surface px-4 py-2.5 shadow-card transition-shadow hover:shadow-card-hover">
                <Link href={`/dashboard/projects/${p.projectId}`} className="font-medium text-aistroyka-text-primary hover:text-aistroyka-accent">
                  {p.projectName}
                </Link>
                <span className={classificationClass(p.healthClassification)}>{classificationLabel(p.healthClassification)}</span>
                <span className="text-aistroyka-text-tertiary">{t("healthRisk", { health: p.healthScore, risk: p.strategicRiskIndex })}</span>
                {p.delayProbabilityHigh && (
                  <span className="rounded-card-sm bg-aistroyka-warning/20 px-1.5 py-0.5 text-xs text-aistroyka-warning">{t("delayHigh")}</span>
                )}
                {p.portfolioOutlier && (
                  <span className="rounded-card-sm bg-aistroyka-error/20 px-1.5 py-0.5 text-xs text-aistroyka-error">{t("portfolioOutlier")}</span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-aistroyka-text-tertiary">{t("noProjectsToRank")}</p>
        )}
      </section>
    </div>
  );
}
