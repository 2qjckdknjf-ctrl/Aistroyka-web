import { getTranslations } from "next-intl/server";
import { bindRequestLocale } from "@/lib/i18n/bind-request-locale";
import { SectionHeader } from "@/components/ui";
import { PlatformLeadDetailClient } from "@/components/platform-admin/PlatformLeadDetailClient";

export const dynamic = "force-dynamic";

export default async function PlatformAdminLeadDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const locale = await bindRequestLocale(params);
  const tPage = await getTranslations({ locale, namespace: "dashboardPageMeta" });
  return (
    <>
      <SectionHeader title={tPage("leadDetailTitle")} subtitle={tPage("leadDetailSubtitle")} />
      <PlatformLeadDetailClient />
    </>
  );
}
