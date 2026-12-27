"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui-lite";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";
import {
  localizeExecutiveSummary,
  localizeHealthClassification,
  localizeStrategicClassification,
} from "@/lib/intelligence/intelligence-copy";

type HealthClassification = "Healthy" | "Moderate" | "Unstable" | "Critical";
type StrategicClassification = "Stable" | "Watch" | "Critical";
type DelayProbability = "low" | "medium" | "high";

function healthStatusStyles(c: HealthClassification): {
  bar: string;
  tint: string;
  badgeVariant: "success" | "warning" | "danger" | "neutral";
} {
  if (c === "Healthy") return { bar: "border-l-aistroyka-success", tint: "bg-aistroyka-success/10", badgeVariant: "success" };
  if (c === "Moderate") return { bar: "border-l-aistroyka-warning", tint: "bg-aistroyka-warning/10", badgeVariant: "warning" };
  if (c === "Unstable" || c === "Critical") return { bar: "border-l-aistroyka-error", tint: "bg-aistroyka-error/10", badgeVariant: "danger" };
  return { bar: "border-l-aistroyka-border-strong", tint: "bg-aistroyka-surface-raised/50", badgeVariant: "neutral" };
}

function strategicBadgeVariant(c: StrategicClassification): "success" | "warning" | "danger" | "neutral" {
  if (c === "Stable") return "success";
  if (c === "Watch") return "warning";
  if (c === "Critical") return "danger";
  return "neutral";
}

function delayLabel(p: DelayProbability, tDetail: (key: string) => string): string {
  if (p === "high") return tDetail("high");
  if (p === "medium") return tDetail("medium");
  return tDetail("low");
}

export function ExecutiveOverviewBlock({
  completionPercent,
  healthScore,
  healthClassification,
  strategicRiskIndex,
  strategicClassification,
  delayProbability,
  executiveSummary,
  hasData,
}: {
  completionPercent: number;
  healthScore: number;
  healthClassification: HealthClassification;
  strategicRiskIndex: number;
  strategicClassification: StrategicClassification;
  delayProbability: DelayProbability;
  executiveSummary: string;
  hasData: boolean;
}) {
  const tDetail = useTranslations("dashboardDetail");
  const tHealth = useTranslations("health");
  if (!hasData) {
    return (
      <DashboardGlassCard>
        <p className="text-sm text-aistroyka-text-secondary">
          {tDetail("executiveOverviewEmpty")}
        </p>
      </DashboardGlassCard>
    );
  }

  const { bar, tint, badgeVariant } = healthStatusStyles(healthClassification);

  return (
    <DashboardGlassCard className={`border-l-4 ${bar} ${tint}`}>
      {/* Health as dominant KPI: large, central */}
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-3">
          <span className="text-3xl font-semibold tracking-tight text-aistroyka-text-primary sm:text-4xl">
            {healthScore}
          </span>
          <span className="text-lg font-medium text-aistroyka-text-tertiary sm:text-xl">{tDetail("healthScore")}</span>
          <Badge variant={badgeVariant} className="px-2.5 py-1 font-semibold">
            {localizeHealthClassification(healthClassification, tHealth)}
          </Badge>
        </div>
        {/* Secondary: Strategic Risk */}
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <div>
            <span className="text-aistroyka-text-tertiary">{tDetail("strategicRisk")} </span>
            <span className="font-semibold text-aistroyka-text-primary">{strategicRiskIndex}</span>
            <Badge variant={strategicBadgeVariant(strategicClassification)} className="ml-1.5">
              {localizeStrategicClassification(strategicClassification, tDetail)}
            </Badge>
          </div>
          <span className="text-aistroyka-text-tertiary">|</span>
          <div>
            <span className="text-aistroyka-text-tertiary">{tDetail("delay")} </span>
            <Badge
              variant={
                delayProbability === "high" ? "danger" : delayProbability === "medium" ? "warning" : "neutral"
              }
            >
              {delayLabel(delayProbability, tDetail)}
            </Badge>
          </div>
        </div>
      </div>
      {/* Contextual: Completion */}
      <div className="mt-4 flex items-center gap-2 text-sm text-aistroyka-text-secondary">
        <span>{tDetail("completion")}</span>
        <span className="font-medium text-aistroyka-text-primary">{completionPercent}%</span>
      </div>
      {executiveSummary ? (
        <p className="mt-4 max-w-prose border-t border-aistroyka-border-subtle/80 pt-4 text-sm leading-relaxed text-aistroyka-text-primary">
          {localizeExecutiveSummary(executiveSummary, tDetail)}
        </p>
      ) : null}
    </DashboardGlassCard>
  );
}
