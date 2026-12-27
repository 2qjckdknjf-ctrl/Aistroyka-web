import { getTranslations } from "next-intl/server";
import { bindRequestLocale } from "@/lib/i18n/bind-request-locale";
import { SectionHeader } from "@/components/ui";
import { AdminJobsClient } from "./AdminJobsClient";

export default async function AdminJobsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await bindRequestLocale(params);
  const t = await getTranslations({ locale, namespace: "nav" });
  const tPage = await getTranslations({ locale, namespace: "dashboardPageMeta" });
  return (
    <>
      <SectionHeader
        title={t("adminJobs")}
        subtitle={tPage("adminJobsSubtitle")}
      />
      <AdminJobsClient />
    </>
  );
}
