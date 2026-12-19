import { getTranslations } from "next-intl/server";
import { bindRequestLocale } from "@/lib/i18n/bind-request-locale";
import { SectionHeader } from "@/components/ui";
import { AdminPushOutboxClient } from "./AdminPushOutboxClient";

export default async function AdminPushPage({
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
        title={t("adminPush")}
        subtitle={tPage("adminPushSubtitle")}
      />
      <AdminPushOutboxClient />
    </>
  );
}
