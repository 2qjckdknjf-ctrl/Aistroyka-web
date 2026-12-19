"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge, Skeleton } from "@/components/ui";
import type { WorkloadInboxResult, WorkloadItem } from "@/lib/domain/workload/workload.types";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";
import {
  localizeWorkloadPriority,
  localizeWorkloadReason,
  localizeWorkloadTitle,
} from "@/app/[locale]/(dashboard)/dashboard/workload/workload-copy";

async function fetchStakeholderWorkload(): Promise<WorkloadInboxResult> {
  const res = await fetch("/api/v1/workload?audience=stakeholder", { credentials: "include" });
  if (!res.ok) {
    throw new Error("workload_load_failed");
  }
  const j = await res.json();
  return j.data;
}

function priBadge(p: string, tDetail: ReturnType<typeof useTranslations>) {
  const label = localizeWorkloadPriority(p, (key) => tDetail(key));
  if (p === "urgent") return <Badge className="bg-aistroyka-error/20 text-aistroyka-error">{label}</Badge>;
  if (p === "high") return <Badge className="bg-aistroyka-warning/20 text-aistroyka-warning">{label}</Badge>;
  return <Badge className="text-aistroyka-text-tertiary">{label}</Badge>;
}

export function ClientPortalWorkloadSection({ projectId }: { projectId: string }) {
  const tDetail = useTranslations("dashboardDetail");
  const tCanon = useTranslations("canon");
  const q = useQuery({
    queryKey: ["workload", "stakeholder", projectId],
    queryFn: fetchStakeholderWorkload,
  });

  const items = (q.data?.items ?? []).filter((i: WorkloadItem) => i.project_id === projectId);

  if (q.isPending) {
    return (
      <DashboardGlassCard className="p-4 border-l-4 border-l-aistroyka-info">
        <Skeleton className="h-16 w-full" />
      </DashboardGlassCard>
    );
  }

  if (q.isError) {
    return null;
  }

  if (items.length === 0) {
    return null;
  }

  return (
    <DashboardGlassCard className="p-4 border-l-4 border-l-aistroyka-info">
      <h3 className="font-semibold text-aistroyka-text-primary">{tDetail("waitingOnYou")}</h3>
      <p className="mt-1 text-sm text-aistroyka-text-secondary">
        {tDetail("waitingOnYouHint")}
      </p>
      <ul className="mt-3 space-y-3">
        {items.map((w) => (
          <li key={w.id} className="rounded border border-aistroyka-border-subtle p-3">
            <div className="flex flex-wrap items-center gap-2">
              {priBadge(w.priority, tDetail)}
              <span className="font-medium text-aistroyka-text-primary">
                {localizeWorkloadTitle(w.title, (key, values) => tDetail(key, values))}
              </span>
            </div>
            <p className="mt-1 text-sm text-aistroyka-text-secondary">
              {localizeWorkloadReason(
                w.reason,
                (key, values) => tDetail(key, values),
                (key) => tCanon(key),
              )}
            </p>
            <Link href={w.action_url} className="mt-2 inline-block text-sm font-medium text-aistroyka-accent hover:underline">
              {tDetail("takeAction")}
            </Link>
          </li>
        ))}
      </ul>
    </DashboardGlassCard>
  );
}
