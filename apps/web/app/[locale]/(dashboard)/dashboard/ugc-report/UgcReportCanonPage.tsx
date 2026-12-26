"use client";

import { useTranslations } from "next-intl";
import { DashboardCanonRouteShell } from "@/components/canon/DashboardCanonRouteShell";
import { UgcReportClient } from "./UgcReportClient";

export function UgcReportCanonPage() {
  const t = useTranslations("dashboard.ugcReport");

  return (
    <DashboardCanonRouteShell title={t("title")}>
      <UgcReportClient />
    </DashboardCanonRouteShell>
  );
}
