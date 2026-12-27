"use client";

import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui";
import { PLATFORM_ADMIN_BASE_PATH, PLATFORM_ADMIN_PREFERRED_HOST } from "@/lib/platform-admin/constants";
import type { RomaQualityDashboard } from "@/lib/platform-admin/roma-quality-dashboard.types";
import type {
  ConfidenceLevel,
  ReleaseDecision,
  RomaEngineeringIntelligence,
} from "@/lib/platform-admin/roma-engineering-intelligence.types";
import {
  blockerSeverityBadgeVariant,
  confidenceBadgeVariant,
  formatPercent,
  formatTimestamp,
  productAreaBadgeVariant,
  qualityStatusBadgeVariant,
  readinessBadgeVariant,
  releaseDecisionBadgeVariant,
  releaseDecisionBorderClass,
} from "@/lib/platform-admin/quality-dashboard-ui";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";

type Props = {
  dashboard: RomaQualityDashboard;
  intelligence: RomaEngineeringIntelligence;
};

function SummaryMetric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-[9rem] flex-1 rounded-card border border-aistroyka-border-subtle bg-aistroyka-surface-raised px-aistroyka-3 py-aistroyka-2">
      <p className="text-aistroyka-caption font-semibold uppercase tracking-wide text-aistroyka-text-tertiary">
        {label}
      </p>
      <p className="mt-aistroyka-1 text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">{value}</p>
      {hint ? <p className="mt-aistroyka-1 text-aistroyka-footnote text-aistroyka-text-tertiary">{hint}</p> : null}
    </div>
  );
}

export function PlatformAdminTestingClient({ dashboard, intelligence }: Props) {
  const t = useTranslations("platformAdmin");
  const locale = useLocale();
  const d = dashboard;
  const intel = intelligence;
  const summary = intel.ownerSummary;
  const unknown = t("unknown");

  function areaStatusLabel(status: "affected" | "not_affected" | "unknown"): string {
    switch (status) {
      case "affected":
        return t("areaAffected");
      case "not_affected":
        return t("areaNotAffected");
      case "unknown":
        return unknown;
      default: {
        const _exhaustive: never = status;
        return _exhaustive;
      }
    }
  }

  function severityLabel(severity: string): string {
    switch (severity) {
      case "critical":
        return t("severityCritical");
      case "warning":
        return t("severityWarning");
      case "information":
        return t("severityInformation");
      case "unknown":
        return unknown;
      default:
        return severity;
    }
  }

  function releaseDecisionDisplay(decision: ReleaseDecision): string {
    switch (decision) {
      case "ready":
        return t("decisionReady");
      case "not_ready":
        return t("decisionNotReady");
      case "ready_with_warnings":
        return t("decisionReadyWithWarnings");
      case "unknown":
        return unknown;
      default: {
        const _exhaustive: never = decision;
        return _exhaustive;
      }
    }
  }

  function confidenceDisplay(level: ConfidenceLevel): string {
    switch (level) {
      case "high":
        return t("confidenceHigh");
      case "medium":
        return t("confidenceMedium");
      case "low":
        return t("confidenceLow");
      default: {
        const _exhaustive: never = level;
        return _exhaustive;
      }
    }
  }

  const releaseDecisionText = releaseDecisionDisplay(intel.releaseDecision);
  const confidenceText = confidenceDisplay(intel.confidenceScore);
  const readinessScoreText = formatPercent(
    d.platformStatus.releaseReadinessPercent,
    t("scoreUnavailable")
  );

  return (
    <section className="space-y-aistroyka-6" aria-label={t("testingAria")}>
      <DashboardGlassCard className={`p-aistroyka-5 ${releaseDecisionBorderClass(intel.releaseDecision)}`}>
        <div className="flex flex-wrap items-start justify-between gap-aistroyka-3">
          <div className="min-w-0 flex-1">
            <p className="text-aistroyka-caption font-semibold uppercase tracking-wide text-aistroyka-text-tertiary">
              {t("ownerOperatorSummary")}
            </p>
            <h1 className="mt-aistroyka-1 text-aistroyka-title2 font-bold tracking-tight text-aistroyka-text-primary sm:text-aistroyka-title">
              {t("testingTitle")}
            </h1>
            <p className="mt-aistroyka-2 max-w-3xl text-aistroyka-subheadline text-aistroyka-text-secondary">
              {intel.engineeringAssessment}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-aistroyka-2">
            <Badge variant={releaseDecisionBadgeVariant(intel.releaseDecision)} className="text-sm">
              {releaseDecisionText}
            </Badge>
            <Badge variant={confidenceBadgeVariant(intel.confidenceScore)}>
              {t("confidenceBadge", { level: confidenceText })}
            </Badge>
            <Badge variant="neutral">{t("readOnly")}</Badge>
          </div>
        </div>

        <div className="mt-aistroyka-4 flex flex-wrap gap-aistroyka-2">
          <SummaryMetric label={t("releaseRecommendation")} value={releaseDecisionText} />
          <SummaryMetric label={t("confidence")} value={confidenceText} />
          <SummaryMetric label={t("readinessScore")} value={readinessScoreText} />
          <SummaryMetric label={t("criticalBlockers")} value={String(summary.criticalBlockersCount)} />
          <SummaryMetric label={t("warnings")} value={String(summary.warningCount)} />
          <SummaryMetric
            label={t("evidenceCoverage")}
            value={formatPercent(summary.evidenceCoveragePercent, unknown)}
          />
          <SummaryMetric label={t("environment")} value={summary.environment} hint={d.environment.appUrl ?? undefined} />
          <SummaryMetric
            label={t("lastUpdated")}
            value={formatTimestamp(summary.lastUpdated, locale, unknown)}
          />
        </div>

        <div className="mt-aistroyka-4 rounded-card border border-aistroyka-border-subtle bg-aistroyka-surface-raised px-aistroyka-4 py-aistroyka-3">
          <p className="text-aistroyka-caption font-semibold uppercase text-aistroyka-text-tertiary">{t("nextSafeAction")}</p>
          <p className="mt-aistroyka-1 text-aistroyka-subheadline text-aistroyka-text-primary">{summary.nextSafeAction}</p>
        </div>

        <p className="mt-aistroyka-3 text-aistroyka-footnote text-aistroyka-text-tertiary">
          {t("testingFootnote")}{" "}
          <code className="rounded bg-aistroyka-surface-raised px-1">/[locale]{PLATFORM_ADMIN_BASE_PATH}/testing</code>
          {d.environment.preferredAdminHost ? (
            <>
              {" "}
              {t("preferredHostPending", { host: PLATFORM_ADMIN_PREFERRED_HOST })}
            </>
          ) : null}
        </p>
      </DashboardGlassCard>

      <DashboardGlassCard className="p-aistroyka-5">
        <h2 className="text-aistroyka-headline font-semibold text-aistroyka-text-primary">{t("whyThisDecision")}</h2>
        <p className="mt-aistroyka-1 text-aistroyka-footnote text-aistroyka-text-tertiary">{t("whyThisDecisionHint")}</p>
        {intel.decisionReasons.length > 0 ? (
          <ul className="mt-aistroyka-4 space-y-aistroyka-3">
            {intel.decisionReasons.map((reason) => (
              <li
                key={`${reason.component}-${reason.title}`}
                className="rounded-card border border-aistroyka-border-subtle px-aistroyka-4 py-aistroyka-3"
              >
                <div className="flex flex-wrap items-center gap-aistroyka-2">
                  <p className="font-medium text-aistroyka-text-primary">{reason.title}</p>
                  <Badge variant={blockerSeverityBadgeVariant(reason.severity)}>{severityLabel(reason.severity)}</Badge>
                  <span className="text-aistroyka-caption text-aistroyka-text-tertiary">{reason.component}</span>
                </div>
                <dl className="mt-aistroyka-3 grid gap-aistroyka-2 text-aistroyka-footnote sm:grid-cols-2">
                  <div>
                    <dt className="text-aistroyka-text-tertiary">{t("evidence")}</dt>
                    <dd className="text-aistroyka-text-secondary">{reason.evidence}</dd>
                  </div>
                  <div>
                    <dt className="text-aistroyka-text-tertiary">{t("impact")}</dt>
                    <dd className="text-aistroyka-text-secondary">{reason.impact}</dd>
                  </div>
                  <div>
                    <dt className="text-aistroyka-text-tertiary">{t("recommendation")}</dt>
                    <dd className="text-aistroyka-text-secondary">{reason.recommendation}</dd>
                  </div>
                  <div>
                    <dt className="text-aistroyka-text-tertiary">{t("recheckWhen")}</dt>
                    <dd className="text-aistroyka-text-secondary">{reason.recheckCondition}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-aistroyka-4 text-aistroyka-subheadline text-aistroyka-text-secondary">{t("noMaterialIssues")}</p>
        )}
      </DashboardGlassCard>

      <DashboardGlassCard className="p-aistroyka-5">
        <h2 className="text-aistroyka-headline font-semibold text-aistroyka-text-primary">{t("businessImpact")}</h2>
        <p className="mt-aistroyka-1 text-aistroyka-footnote text-aistroyka-text-tertiary">{t("businessImpactHint")}</p>
        <div className="mt-aistroyka-4 grid gap-aistroyka-2 sm:grid-cols-2 lg:grid-cols-3">
          {intel.affectedProductAreas.map((area) => (
            <div
              key={area.id}
              className="rounded-card border border-aistroyka-border-subtle px-aistroyka-3 py-aistroyka-2"
            >
              <div className="flex items-center justify-between gap-aistroyka-2">
                <p className="font-medium text-aistroyka-text-primary">{area.label}</p>
                <Badge variant={productAreaBadgeVariant(area.status)}>{areaStatusLabel(area.status)}</Badge>
              </div>
              {area.evidence ? (
                <p className="mt-aistroyka-1 text-aistroyka-footnote text-aistroyka-text-secondary">{area.evidence}</p>
              ) : (
                <p className="mt-aistroyka-1 text-aistroyka-footnote text-aistroyka-text-tertiary">{t("noEvidenceOfImpact")}</p>
              )}
            </div>
          ))}
        </div>
      </DashboardGlassCard>

      <DashboardGlassCard className="border border-dashed border-aistroyka-border-subtle p-aistroyka-5">
        <div className="flex flex-wrap items-center justify-between gap-aistroyka-2">
          <h2 className="text-aistroyka-headline font-semibold text-aistroyka-text-primary">{t("dataCoverageTrust")}</h2>
          <Badge variant={intel.confidenceScore === "low" ? "danger" : intel.confidenceScore === "medium" ? "warning" : "neutral"}>
            {formatPercent(d.dataCoverage.coveragePercent, unknown)}
          </Badge>
        </div>
        <p className="mt-aistroyka-3 text-aistroyka-subheadline text-aistroyka-text-secondary">{intel.coverageExplanation}</p>
        <p className="mt-aistroyka-2 text-aistroyka-footnote text-aistroyka-text-tertiary">
          {t("lastRefresh", {
            time: formatTimestamp(d.dataCoverage.lastRefresh, locale, unknown),
            connected: d.dataCoverage.connectedCount,
            total: d.dataCoverage.totalCatalogCount,
          })}
        </p>
        {intel.coverageBlindSpots.length > 0 ? (
          <div className="mt-aistroyka-4">
            <p className="text-aistroyka-caption font-semibold uppercase text-aistroyka-text-tertiary">{t("blindSpots")}</p>
            <ul className="mt-aistroyka-2 list-disc space-y-aistroyka-1 pl-aistroyka-5 text-aistroyka-footnote text-aistroyka-text-secondary">
              {intel.coverageBlindSpots.slice(0, 8).map((spot) => (
                <li key={spot}>{spot}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </DashboardGlassCard>

      <details className="rounded-card border border-aistroyka-border-subtle bg-aistroyka-surface p-aistroyka-4">
        <summary className="cursor-pointer text-aistroyka-headline font-semibold text-aistroyka-text-primary">
          {t("detailedProbeDashboard")}
        </summary>
        <div className="mt-aistroyka-5 space-y-aistroyka-6">
          <div>
            <h3 className="mb-aistroyka-3 text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">{t("domainOverview")}</h3>
            <div className="grid gap-aistroyka-3 sm:grid-cols-2 lg:grid-cols-3">
              {d.domainSections.map((section) => (
                <DashboardGlassCard key={section.id} className="p-aistroyka-4">
                  <div className="flex items-center justify-between gap-aistroyka-2">
                    <h4 className="font-semibold text-aistroyka-text-primary">{section.label}</h4>
                    <Badge variant={qualityStatusBadgeVariant(section.status)}>{section.statusLabel}</Badge>
                  </div>
                  <p className="mt-aistroyka-2 text-aistroyka-footnote text-aistroyka-text-secondary">{section.summary}</p>
                </DashboardGlassCard>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-aistroyka-3 text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">{t("systemComponents")}</h3>
            <div className="grid gap-aistroyka-3 sm:grid-cols-2 lg:grid-cols-3">
              {d.systemComponents.map((component) => (
                <DashboardGlassCard key={component.id} className="p-aistroyka-4">
                  <div className="flex items-center justify-between gap-aistroyka-2">
                    <h4 className="font-semibold text-aistroyka-text-primary">{component.name}</h4>
                    <Badge variant={qualityStatusBadgeVariant(component.status)}>{component.statusLabel}</Badge>
                  </div>
                  <p className="mt-aistroyka-2 text-aistroyka-footnote text-aistroyka-text-secondary">{component.details}</p>
                </DashboardGlassCard>
              ))}
            </div>
          </div>

          <DashboardGlassCard className="p-aistroyka-4">
            <h3 className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">{t("releaseReadiness")}</h3>
            <div className="mt-aistroyka-3 grid gap-aistroyka-2 sm:grid-cols-2 lg:grid-cols-4">
              {d.releaseReadiness.map((category) => (
                <div key={category.id} className="rounded-card border border-aistroyka-border-subtle px-aistroyka-3 py-aistroyka-2">
                  <div className="flex items-center justify-between gap-aistroyka-2">
                    <p className="font-medium text-aistroyka-text-primary">{category.label}</p>
                    <Badge variant={readinessBadgeVariant(category.level)}>{formatPercent(category.percent, unknown)}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </DashboardGlassCard>

          <DashboardGlassCard className="p-aistroyka-4">
            <h3 className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">{t("platformTimeline")}</h3>
            <dl className="mt-aistroyka-3 grid gap-aistroyka-2 sm:grid-cols-2 lg:grid-cols-3">
              {d.platformTimeline.map((event) => (
                <div key={event.id}>
                  <dt className="text-aistroyka-caption text-aistroyka-text-tertiary">{event.label}</dt>
                  <dd className="font-medium text-aistroyka-text-primary">{event.displayValue}</dd>
                </div>
              ))}
            </dl>
          </DashboardGlassCard>

          <div className="grid gap-aistroyka-4 lg:grid-cols-2">
            <div>
              <p className="text-aistroyka-caption font-semibold uppercase text-aistroyka-text-tertiary">{t("connectedSources")}</p>
              <ul className="mt-aistroyka-2 space-y-aistroyka-2">
                {d.dataCoverage.available.map((source) => (
                  <li key={source.id} className="rounded-card border border-aistroyka-border-subtle px-aistroyka-3 py-aistroyka-2 text-aistroyka-footnote">
                    <span className="font-medium text-aistroyka-text-primary">{source.label}</span>
                    <span className="text-aistroyka-text-tertiary"> — {source.summary}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-aistroyka-caption font-semibold uppercase text-aistroyka-text-tertiary">{t("unavailableSources")}</p>
              <ul className="mt-aistroyka-2 space-y-aistroyka-2">
                {d.dataCoverage.unavailable.map((source) => (
                  <li key={source.id} className="rounded-card border border-aistroyka-border-subtle px-aistroyka-3 py-aistroyka-2 text-aistroyka-footnote">
                    <span className="font-medium text-aistroyka-text-primary">{source.label}</span>
                    <span className="text-aistroyka-text-tertiary"> — {source.summary}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </details>
    </section>
  );
}
