"use client";

import { useTranslations } from "next-intl";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";

export function PlatformBillingPilotHeader() {
  const tPage = useTranslations("dashboardPageMeta");

  return (
    <DashboardGlassCard className="mb-aistroyka-8 border-l-4 border-l-aistroyka-accent">
      <h1 className="text-aistroyka-title2 font-bold tracking-tight text-aistroyka-text-primary sm:text-aistroyka-title">
        {tPage("billingPilotTitle")}
      </h1>
      <p className="mt-aistroyka-1 text-aistroyka-subheadline text-aistroyka-text-secondary">
        {tPage("billingPilotSubtitle")}
      </p>
    </DashboardGlassCard>
  );
}
