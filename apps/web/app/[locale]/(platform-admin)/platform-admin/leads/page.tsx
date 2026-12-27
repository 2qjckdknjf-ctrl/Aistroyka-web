import { getTranslations } from "next-intl/server";
import { bindRequestLocale } from "@/lib/i18n/bind-request-locale";
import { SectionHeader } from "@/components/ui";
import { PlatformLeadsClient } from "@/components/platform-admin/PlatformLeadsClient";

export const dynamic = "force-dynamic";

export default async function PlatformAdminLeadsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await bindRequestLocale(params);
  const tPage = await getTranslations({ locale, namespace: "dashboardPageMeta" });
  return (
    <>
      <SectionHeader title={tPage("contactLeadsTitle")} subtitle={tPage("contactLeadsSubtitle")} />
      <PlatformLeadsClient />
    </>
  );
}
