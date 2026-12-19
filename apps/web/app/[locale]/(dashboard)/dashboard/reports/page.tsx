import { getTranslations } from "next-intl/server";
import { bindRequestLocale } from "@/lib/i18n/bind-request-locale";
import { CanonPageHeader } from "@/components/canon/CanonPageHeader";
import { DashboardReportsClient } from "../daily-reports/DashboardReportsClient";

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await bindRequestLocale(params);
  const t = await getTranslations({ locale, namespace: "nav" });
  const tPage = await getTranslations({ locale, namespace: "dashboardPageMeta" });

  return (
    <div className="space-y-4">
      <CanonPageHeader
        title={t("reports")}
        subtitle={tPage("reportsSubtitle")}
        showFavorite={false}
      />
      <DashboardReportsClient basePath="/dashboard/reports" skin="canon" />
    </div>
  );
}
