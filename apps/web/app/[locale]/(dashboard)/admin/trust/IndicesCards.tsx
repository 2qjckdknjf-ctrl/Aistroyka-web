"use client";

import { useTranslations } from "next-intl";

import { EmptyState } from "@/components/ui";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";
import { localizeTrustIndexLevel } from "@/lib/i18n/trust-labels";

type Latest = {
  day: string;
  governance_risk_index: number;
  ai_trust_index: number;
  meta_stability_index: number;
  labels: Record<string, string>;
  reasons: Record<string, string[]>;
} | null;

export function IndicesCards({ latest }: { latest: Latest }) {
  const tDetail = useTranslations("dashboardDetail");
  if (!latest) {
    return (
      <DashboardGlassCard>
        <EmptyState icon={<span className="text-2xl text-aistroyka-text-tertiary">—</span>} title={tDetail("noIndices")} subtitle={tDetail("runTrustAggregationHint")} />
      </DashboardGlassCard>
    );
  }
  const griLabel = localizeTrustIndexLevel(latest.labels?.gri_label, tDetail);
  const msiLabel = localizeTrustIndexLevel(latest.labels?.msi_label, tDetail);
  const griReasons = latest.reasons?.gri_reasons ?? [];
  const msiReasons = latest.reasons?.msi_reasons ?? [];
  return (
    <div className="grid gap-aistroyka-4 sm:grid-cols-2 lg:grid-cols-4">
      <DashboardGlassCard>
        <h3 className="text-aistroyka-caption text-aistroyka-text-tertiary">{tDetail("governanceRiskIndex")}</h3>
        <p className="mt-1 text-aistroyka-title3 font-bold text-aistroyka-text-primary">{(latest.governance_risk_index * 100).toFixed(0)}% ({griLabel})</p>
        <ul className="mt-2 list-inside list-disc text-aistroyka-caption text-aistroyka-text-secondary">{griReasons.slice(0, 3).map((r, i) => <li key={i}>{r}</li>)}</ul>
      </DashboardGlassCard>
      <DashboardGlassCard>
        <h3 className="text-aistroyka-caption text-aistroyka-text-tertiary">{tDetail("orgConfidence")}</h3>
        <p className="mt-1 text-aistroyka-headline font-semibold text-aistroyka-text-primary">{tDetail("fromOrgDaily")}</p>
      </DashboardGlassCard>
      <DashboardGlassCard>
        <h3 className="text-aistroyka-caption text-aistroyka-text-tertiary">{tDetail("orgStability")}</h3>
        <p className="mt-1 text-aistroyka-headline font-semibold text-aistroyka-text-primary">{tDetail("fromOrgDaily")}</p>
      </DashboardGlassCard>
      <DashboardGlassCard>
        <h3 className="text-aistroyka-caption text-aistroyka-text-tertiary">{tDetail("metaStability")}</h3>
        <p className="mt-1 text-aistroyka-title3 font-bold text-aistroyka-text-primary">{(latest.meta_stability_index * 100).toFixed(0)}% ({msiLabel})</p>
        <ul className="mt-2 list-inside list-disc text-aistroyka-caption text-aistroyka-text-secondary">{msiReasons.slice(0, 3).map((r, i) => <li key={i}>{r}</li>)}</ul>
      </DashboardGlassCard>
    </div>
  );
}
