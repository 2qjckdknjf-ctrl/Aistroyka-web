"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Skeleton, EmptyState, Badge } from "@/components/ui";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";

type AlertRow = {
  id: string;
  severity: string;
};

type AnomalyRow = {
  id: string;
  severity: string;
};

type JobRow = {
  id: string;
  status: string;
};

type AuditRow = {
  id: string;
  action: string;
};

type SloRow = {
  date: string;
  requests: number;
  errors: number;
  p95_latency_ms: number | null;
};

type ProductControlData = {
  alerts: AlertRow[];
  anomalies: AnomalyRow[];
  jobs: JobRow[];
  audit: AuditRow[];
  slo: SloRow[];
};

const EMPTY_DATA: ProductControlData = {
  alerts: [],
  anomalies: [],
  jobs: [],
  audit: [],
  slo: [],
};

async function fetchJson<T>(url: string, failedMessage: string): Promise<T> {
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) {
    throw new Error(failedMessage);
  }
  return (await response.json()) as T;
}

export function AdminProductControlCenterClient() {
  const t = useTranslations("dashboardDetail");
  const [data, setData] = useState<ProductControlData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const [alertsRes, anomaliesRes, jobsRes, auditRes, sloRes] = await Promise.all([
          fetchJson<{ data?: AlertRow[] }>("/api/v1/admin/alerts?resolved=false", t("controlCenterRequestFailed")),
          fetchJson<{ data?: AnomalyRow[] }>("/api/v1/admin/anomalies?resolved=false&range=30d", t("controlCenterRequestFailed")),
          fetchJson<{ data?: JobRow[] }>("/api/v1/admin/jobs?status=failed&limit=100", t("controlCenterRequestFailed")),
          fetchJson<{ data?: AuditRow[] }>("/api/v1/admin/audit-logs?range=7d", t("controlCenterRequestFailed")),
          fetchJson<{ data?: SloRow[] }>("/api/v1/admin/slo/overview?range=30d", t("controlCenterRequestFailed")),
        ]);

        if (cancelled) return;

        setData({
          alerts: alertsRes.data ?? [],
          anomalies: anomaliesRes.data ?? [],
          jobs: jobsRes.data ?? [],
          audit: auditRes.data ?? [],
          slo: sloRes.data ?? [],
        });
        setError(null);
      } catch (loadError) {
        if (cancelled) return;
        setError(loadError instanceof Error ? loadError.message : t("controlCenterLoadFailed"));
        setData(EMPTY_DATA);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [t]);

  const metrics = useMemo(() => {
    const criticalAlerts = data.alerts.filter((alert) => alert.severity === "critical").length;
    const highAnomalies = data.anomalies.filter((anomaly) => anomaly.severity === "high").length;

    const sloRequests = data.slo.reduce((sum, row) => sum + (row.requests ?? 0), 0);
    const sloErrors = data.slo.reduce((sum, row) => sum + (row.errors ?? 0), 0);
    const errorRate = sloRequests > 0 ? (sloErrors / sloRequests) * 100 : 0;
    const breachDays = new Set(
      data.slo
        .filter((row) => (row.errors ?? 0) > 0 || (row.p95_latency_ms ?? 0) > 2500)
        .map((row) => row.date)
    ).size;

    const communicationActions = new Set(["invite", "report_submit", "report_review", "task_assignment"]);
    const communicationEvents = data.audit.filter((row) => communicationActions.has(row.action)).length;

    return {
      criticalAlerts,
      highAnomalies,
      failedJobs: data.jobs.length,
      openAlerts: data.alerts.length,
      activeAnomalies: data.anomalies.length,
      communicationEvents,
      breachDays,
      errorRate,
    };
  }, [data]);

  if (loading) {
    return (
      <DashboardGlassCard>
        <Skeleton lines={8} />
      </DashboardGlassCard>
    );
  }

  if (error) {
    return (
      <DashboardGlassCard>
        <EmptyState title={t("controlCenterUnavailable")} subtitle={error} icon={<span className="text-2xl">⚠️</span>} />
      </DashboardGlassCard>
    );
  }

  return (
    <DashboardGlassCard>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-aistroyka-headline font-semibold text-aistroyka-text-primary">{t("controlCenterTitle")}</h2>
          <p className="mt-1 text-aistroyka-subheadline text-aistroyka-text-secondary">
            {t("controlCenterHint")}
          </p>
        </div>
        <Badge variant={metrics.criticalAlerts > 0 ? "warning" : "success"}>
          {metrics.criticalAlerts > 0 ? t("controlCenterAttention") : t("controlCenterStable")}
        </Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-[var(--aistroyka-radius-lg)] border border-aistroyka-border-subtle p-3">
          <p className="text-aistroyka-caption uppercase tracking-wide text-aistroyka-text-tertiary">{t("controlCenterIncidents")}</p>
          <p className="mt-2 text-aistroyka-title3 font-semibold text-aistroyka-text-primary">{t("controlCenterOpenAlerts", { count: metrics.openAlerts })}</p>
          <p className="mt-1 text-aistroyka-caption text-aistroyka-text-secondary">
            {t("controlCenterIncidentStats", {
              critical: metrics.criticalAlerts,
              anomalies: metrics.highAnomalies,
              jobs: metrics.failedJobs,
            })}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link href="/admin/system" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
              {t("controlCenterSystemMetrics")}
            </Link>
            <Link href="/admin/jobs" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
              {t("controlCenterFailedJobs")}
            </Link>
            <Link href="/admin/operator" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
              {t("controlCenterIncidentActions")}
            </Link>
          </div>
        </div>

        <div className="rounded-[var(--aistroyka-radius-lg)] border border-aistroyka-border-subtle p-3">
          <p className="text-aistroyka-caption uppercase tracking-wide text-aistroyka-text-tertiary">{t("controlCenterQuality")}</p>
          <p className="mt-2 text-aistroyka-title3 font-semibold text-aistroyka-text-primary">{t("controlCenterSloBreachDays", { count: metrics.breachDays })}</p>
          <p className="mt-1 text-aistroyka-caption text-aistroyka-text-secondary">
            {t("controlCenterSloErrorRate", { rate: metrics.errorRate.toFixed(2) })}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link href="/admin/trust" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
              {t("controlCenterTrust")}
            </Link>
            <Link href="/admin/governance" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
              {t("controlCenterGovernance")}
            </Link>
            <Link href="/admin/operator" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
              {t("controlCenterTestOps")}
            </Link>
          </div>
        </div>

        <div className="rounded-[var(--aistroyka-radius-lg)] border border-aistroyka-border-subtle p-3 sm:col-span-2">
          <p className="text-aistroyka-caption uppercase tracking-wide text-aistroyka-text-tertiary">{t("controlCenterCommunication")}</p>
          <p className="mt-2 text-aistroyka-title3 font-semibold text-aistroyka-text-primary">{t("controlCenterEvents7d", { count: metrics.communicationEvents })}</p>
          <p className="mt-1 text-aistroyka-caption text-aistroyka-text-secondary">
            {t("controlCenterCommunicationHint")}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link href="/admin/ai/requests" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
              {t("controlCenterAiExplorer")}
            </Link>
            <Link href="/admin/operator" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
              {t("controlCenterOperatorCommands")}
            </Link>
          </div>
        </div>
      </div>
    </DashboardGlassCard>
  );
}
