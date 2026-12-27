"use client";

import { useTranslations } from "next-intl";
import {
  localizeDataSufficiency,
  localizeExecutiveHeadline,
  localizeExecutiveSummary,
  localizeGeneratedIntelligenceText,
} from "@/lib/intelligence/intelligence-copy";
import type { ExecutiveSummaryData, ExecutiveProjectSummaryData } from "./types";
import { IntelligenceCard } from "./IntelligenceCard";

export function SummaryCard({
  summary,
}: {
  summary: ExecutiveSummaryData | ExecutiveProjectSummaryData;
}) {
  const tDetail = useTranslations("dashboardDetail");
  const tHealth = useTranslations("health");
  return (
    <IntelligenceCard title={tDetail("executiveSummary")} aria-label={tDetail("executiveSummary")}>
      <p className="text-aistroyka-subheadline font-medium text-aistroyka-text-primary">
        {localizeExecutiveHeadline(summary.headline, summary.healthLabel, tDetail, tHealth)}
      </p>
      <p className="mt-2 text-aistroyka-subheadline text-aistroyka-text-secondary">
        {localizeExecutiveSummary(summary.summary, tDetail)}
      </p>
      {summary.topRisks.length > 0 && (
        <ul className="mt-3 list-disc space-y-1 pl-4 text-aistroyka-subheadline text-aistroyka-text-secondary">
          {summary.topRisks.slice(0, 5).map((r, i) => (
            <li key={i}>{localizeGeneratedIntelligenceText(r, tDetail)}</li>
          ))}
        </ul>
      )}
      {summary.recommendedActions.length > 0 && (
        <p className="mt-3 text-aistroyka-caption font-medium text-aistroyka-accent">
          {tDetail("recommended")}: {summary.recommendedActions.slice(0, 3).map((action) => localizeGeneratedIntelligenceText(action, tDetail)).join(" • ")}
        </p>
      )}
      {"dataSufficiency" in summary && summary.dataSufficiency && summary.dataSufficiency !== "sufficient" && (
        <p className="mt-2 text-xs text-aistroyka-text-tertiary">{tDetail("data")}: {localizeDataSufficiency(summary.dataSufficiency, tDetail)}</p>
      )}
      {"missingDataDisclaimer" in summary && summary.missingDataDisclaimer && (
        <p className="mt-2 text-xs text-aistroyka-warning">{localizeGeneratedIntelligenceText(summary.missingDataDisclaimer, tDetail)}</p>
      )}
    </IntelligenceCard>
  );
}
