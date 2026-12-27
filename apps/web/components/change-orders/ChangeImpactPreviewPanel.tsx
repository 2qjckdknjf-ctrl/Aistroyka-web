"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";
import { Skeleton } from "@/components/ui";

type Measure =
  | { status: "known"; value: number; unit: string; source: string }
  | { status: "unknown"; reason: string };

type Consequence = {
  id: string;
  label_key: string;
  relation: "direct" | "downstream";
  dependency: "known" | "assumption";
  delay_days: Measure;
  customer_price: Measure;
  internal_cost?: Measure;
};

type Preview = {
  digest: string;
  fixture_id: string | null;
  source_revoked: boolean;
  recorded_schedule_delta_days: Measure;
  recorded_customer_amount: Measure;
  recorded_internal_cost?: Measure;
  calculated_delay_days: Measure;
  calculated_customer_price: Measure;
  calculated_internal_cost?: Measure;
  currency: string;
  consequences: Consequence[];
};

async function fetchPreview(url: string): Promise<Preview> {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? "preview_failed");
  }
  const j = await res.json();
  return j.data;
}

function MeasureText({
  measure,
  t,
}: {
  measure: Measure;
  t: ReturnType<typeof useTranslations>;
}) {
  if (measure.status === "unknown") {
    return <span>{t("changeImpactUnknown")}</span>;
  }
  const unit = measure.unit === "day" ? t("days") : measure.unit;
  return (
    <span>
      {measure.value} {unit}
    </span>
  );
}

export function ChangeImpactPreviewPanel({
  projectId,
  changeOrderId,
  audience,
}: {
  projectId: string;
  changeOrderId: string;
  audience: "manager" | "stakeholder";
}) {
  const t = useTranslations("dashboardDetail");
  const url =
    audience === "manager"
      ? `/api/v1/projects/${projectId}/change-orders/${changeOrderId}/impact-preview`
      : `/api/v1/portal/projects/${projectId}/change-orders/${changeOrderId}/impact-preview`;
  const q = useQuery({
    queryKey: ["change-impact-preview", audience, projectId, changeOrderId],
    queryFn: () => fetchPreview(url),
  });

  if (q.isPending) {
    return (
      <DashboardGlassCard className="p-4">
        <Skeleton className="h-24" />
      </DashboardGlassCard>
    );
  }
  if (q.isError || !q.data) {
    return (
      <DashboardGlassCard className="p-4">
        <p className="text-sm text-aistroyka-text-secondary" role="alert">
          {t("changeImpactLoadError")}
        </p>
      </DashboardGlassCard>
    );
  }

  const d = q.data;
  return (
    <DashboardGlassCard className="p-4 space-y-3">
      <h2 className="font-semibold">{t("changeImpactPreviewTitle")}</h2>
      <p className="text-xs text-aistroyka-text-tertiary">{t("changeImpactPreviewAdvisory")}</p>
      {d.fixture_id === "partition_relocation" ? (
        <p className="text-sm text-aistroyka-text-secondary">{t("changeImpactFixturePartition")}</p>
      ) : null}
      {d.source_revoked ? (
        <p className="text-sm text-aistroyka-danger" role="alert">
          {t("changeImpactSourceRevoked")}
        </p>
      ) : null}
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-aistroyka-text-tertiary">{t("changeImpactRecordedSchedule")}</dt>
          <dd>
            <MeasureText measure={d.recorded_schedule_delta_days} t={t} />
          </dd>
        </div>
        <div>
          <dt className="text-aistroyka-text-tertiary">{t("changeImpactRecordedCustomerPrice")}</dt>
          <dd>
            <MeasureText measure={d.recorded_customer_amount} t={t} />
          </dd>
        </div>
        {audience === "manager" && d.recorded_internal_cost ? (
          <div>
            <dt className="text-aistroyka-text-tertiary">{t("changeImpactRecordedInternalCost")}</dt>
            <dd>
              <MeasureText measure={d.recorded_internal_cost} t={t} />
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="text-aistroyka-text-tertiary">{t("changeImpactCalculatedDelay")}</dt>
          <dd>
            <MeasureText measure={d.calculated_delay_days} t={t} />
          </dd>
        </div>
        <div>
          <dt className="text-aistroyka-text-tertiary">{t("changeImpactCalculatedCustomerPrice")}</dt>
          <dd>
            <MeasureText measure={d.calculated_customer_price} t={t} />
          </dd>
        </div>
        {audience === "manager" && d.calculated_internal_cost ? (
          <div>
            <dt className="text-aistroyka-text-tertiary">{t("changeImpactCalculatedInternalCost")}</dt>
            <dd>
              <MeasureText measure={d.calculated_internal_cost} t={t} />
            </dd>
          </div>
        ) : null}
      </dl>
      {d.consequences.length > 0 ? (
        <ul className="space-y-2 text-sm">
          {d.consequences.map((c) => (
            <li key={c.id} className="rounded border border-aistroyka-border-subtle p-2">
              <div className="font-medium">{t(c.label_key as never)}</div>
              <div className="text-aistroyka-text-secondary">
                {c.relation === "direct" ? t("changeImpactDirect") : t("changeImpactDownstream")}
                {" · "}
                {c.dependency === "known" ? t("changeImpactKnownDependency") : t("changeImpactAssumption")}
                {" · "}
                <MeasureText measure={c.delay_days} t={t} />
                {" · "}
                <MeasureText measure={c.customer_price} t={t} />
                {audience === "manager" && c.internal_cost ? (
                  <>
                    {" · "}
                    {t("changeImpactInternalCost")}: <MeasureText measure={c.internal_cost} t={t} />
                  </>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-aistroyka-text-secondary">{t("changeImpactNoGraph")}</p>
      )}
      <p className="text-xs text-aistroyka-text-tertiary">
        {t("changeImpactDigest")}: {d.digest.slice(0, 12)}…
      </p>
    </DashboardGlassCard>
  );
}
