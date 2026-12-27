"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CanonPageHeader } from "@/components/canon";
import { actorDisplayLabel } from "@/lib/domain/team/tenant-actor-label";
import { fetchWorkerSummary, WorkerDetailClient } from "./WorkerDetailClient";

export function WorkerDetailCanonPage({ userId }: { userId: string }) {
  const t = useTranslations("dashboardPageMeta");
  const tNav = useTranslations("nav");
  const summaryQuery = useQuery({
    queryKey: ["worker-summary", userId],
    queryFn: () => fetchWorkerSummary(userId),
    enabled: !!userId,
  });
  const workerLabel = actorDisplayLabel(userId, summaryQuery.data?.user_label);

  return (
    <div className="space-y-6">
      <CanonPageHeader
        title={`${tNav("workers")} ${workerLabel}`}
        subtitle={t("workerDetailSubtitle")}
        showFavorite={false}
        actions={
          <Link href="/dashboard/workers" className="canon-ghost-btn text-sm">
            {t("backToWorkers")}
          </Link>
        }
      />
      <div className="canon-glass p-4">
        <dl className="grid gap-2 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-[var(--canon-text-muted)]">
              {t("workerIdLabel")}
            </dt>
            <dd className="text-sm text-[var(--canon-text-primary)]" title={userId}>
              {workerLabel}
            </dd>
            <dd className="font-mono text-xs break-all text-[var(--canon-text-muted)]" title={userId}>
              {userId}
            </dd>
          </div>
        </dl>
      </div>
      <WorkerDetailClient userId={userId} />
      <div className="canon-glass p-4">
        <Link
          href={`/dashboard/workers/${encodeURIComponent(userId)}/days`}
          className="text-sm font-medium text-[var(--canon-cyan)] hover:underline"
        >
          {t("viewDayTimeline")}
        </Link>
      </div>
    </div>
  );
}
