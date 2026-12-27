import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { assertPlatformOwnerPageAccess } from "@/lib/platform-owner/require-platform-owner-page";
import { PlatformAdminShell } from "@/components/platform-admin/PlatformAdminShell";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboardDetail" });
  return {
    title: t("platformAdminDocumentTitle"),
    robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  };
}

export default async function PlatformAdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await assertPlatformOwnerPageAccess({ locale });
  return <PlatformAdminShell>{children}</PlatformAdminShell>;
}
