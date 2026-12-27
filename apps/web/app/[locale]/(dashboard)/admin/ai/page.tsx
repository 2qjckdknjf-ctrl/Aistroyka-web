"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AdminAiOverviewClient } from "./AdminAiOverviewClient";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";

export default function AdminAiPage() {
  const tPage = useTranslations("dashboardPageMeta");
  return (
    <>
      <DashboardGlassCard className="mb-6 border-l-4 border-l-aistroyka-accent">
        <h1 className="text-aistroyka-title2 font-bold tracking-tight text-aistroyka-text-primary sm:text-aistroyka-title">
          {tPage("adminAiObservabilityTitle")}
        </h1>
        <p className="mt-1 text-aistroyka-subheadline text-aistroyka-text-secondary">
          {tPage("adminAiObservabilitySubtitle")}
        </p>
        <p className="mt-3 flex flex-wrap gap-4">
          <Link href="/admin/ai/security" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
            {tPage("adminAiSecurityEventsLink")}
          </Link>
          <Link href="/admin/ai/requests" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
            {tPage("adminAiRequestExplorerLink")}
          </Link>
          <Link href="/admin/ai/guide" className="text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline">
            {tPage("adminAiGuideAnalyticsLink")}
          </Link>
          <span className="text-aistroyka-text-tertiary">·</span>
          <span className="text-aistroyka-subheadline text-aistroyka-text-secondary">
            {tPage("adminAiAuditRollupHint")}
          </span>
        </p>
      </DashboardGlassCard>
      <AdminAiOverviewClient />
    </>
  );
}
