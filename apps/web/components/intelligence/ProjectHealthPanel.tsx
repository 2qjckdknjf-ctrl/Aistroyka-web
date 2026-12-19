"use client";

import { useTranslations } from "next-intl";
import {
  localizeConfidence,
  localizeGeneratedIntelligenceText,
  localizeHealthLabel,
} from "@/lib/intelligence/intelligence-copy";
import type { ProjectHealthData, ProjectHealthScoreData } from "./types";
import { IntelligenceCard } from "./IntelligenceCard";

const LABEL_CLASS: Record<string, string> = {
  healthy: "text-aistroyka-success",
  moderate: "text-aistroyka-warning",
  unstable: "text-aistroyka-warning",
  critical: "text-aistroyka-error",
};

export function ProjectHealthPanel({
  health,
  emptyMessage,
}: {
  health?: ProjectHealthData | ProjectHealthScoreData | null;
  emptyMessage?: string;
}) {
  const tDetail = useTranslations("dashboardDetail");
  const tHealth = useTranslations("health");
  const tRisk = useTranslations("risk");
  const resolvedEmptyMessage = emptyMessage ?? tDetail("healthNotAvailable");
  if (!health) {
    return (
      <IntelligenceCard title={tDetail("projectHealth")} aria-label={tDetail("projectHealth")}>
        <p className="text-aistroyka-subheadline text-aistroyka-text-tertiary">
          {resolvedEmptyMessage}
        </p>
      </IntelligenceCard>
    );
  }
  return (
    <IntelligenceCard title={tDetail("projectHealth")} aria-label={tDetail("projectHealth")}>
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="text-aistroyka-title3 font-bold tabular-nums text-aistroyka-text-primary">
          {health.score}
        </span>
        <span className={`text-aistroyka-subheadline font-semibold uppercase ${LABEL_CLASS[health.label]}`}>
          {localizeHealthLabel(health.label, tHealth)}
        </span>
      </div>
      {health.blockers.length > 0 && (
        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-aistroyka-subheadline text-aistroyka-error">
          {health.blockers.map((b, i) => (
            <li key={i}>{localizeGeneratedIntelligenceText(b, tDetail)}</li>
          ))}
        </ul>
      )}
      {health.missingData.length > 0 && (
        <p className="mt-2 text-aistroyka-caption text-aistroyka-text-secondary">
          {tDetail("missing")}: {health.missingData.map((item) => localizeGeneratedIntelligenceText(item, tDetail)).join(", ")}
        </p>
      )}
      {health.delayIndicators.length > 0 && (
        <p className="mt-1 text-aistroyka-caption text-aistroyka-text-tertiary">
          {tDetail("delays")}: {health.delayIndicators.map((item) => localizeGeneratedIntelligenceText(item, tDetail)).join(", ")}
        </p>
      )}
      {"confidence" in health && health.confidence && (
        <p className="mt-2 text-xs text-aistroyka-text-tertiary">{tDetail("confidence")}: {localizeConfidence(health.confidence, tRisk)}</p>
      )}
      {"missingDataDisclaimer" in health && health.missingDataDisclaimer && (
        <p className="mt-2 text-xs text-aistroyka-warning">{localizeGeneratedIntelligenceText(health.missingDataDisclaimer, tDetail)}</p>
      )}
    </IntelligenceCard>
  );
}
