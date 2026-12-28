import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { publicPageMetadata } from "@/lib/seo/public-page-metadata";
import { routing } from "@/i18n/routing";
import { LegalDocument } from "@/components/public/v43";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "public.accountDeletion" });
  return publicPageMetadata({
    locale,
    pathAfterLocale: "/account-deletion",
    title: t("title"),
    description: t("metaDescription"),
  });
}

export default async function AccountDeletionPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("public.accountDeletion");
  const tLegal = await getTranslations("public.v43.legal");

  return (
    <LegalDocument
      title={t("title")}
      updated={`${t("lastUpdated")}: ${t("updatedOn")}`}
      intro={`${t("reviewNoticeStrong")} ${t("reviewNoticeBody")}`}
      progressLabel={tLegal("progress")}
      summaryTitle={tLegal("summary")}
      summaryItems={[t("summary1"), t("summary2"), t("summary3")]}
      nextLabel={tLegal("next")}
      requestContact={{
        label: t("requestLabel"),
        email: "support@aistroyka.ai",
        href: "mailto:support@aistroyka.ai?subject=" + encodeURIComponent(t("requestSubject")),
        instructions: t("contactBody"),
      }}
      sections={[
        { id: "who", title: t("whoTitle"), body: [t("whoBody")] },
        {
          id: "ios",
          title: t("iosTitle"),
          body: [t("iosBody")],
          bullets: [t("iosStep1"), t("iosStep2"), t("iosStep3")],
        },
        {
          id: "android",
          title: t("androidTitle"),
          body: [t("androidBody")],
        },
        {
          id: "web",
          title: t("webTitle"),
          body: [t("webBody")],
        },
        {
          id: "api",
          title: t("apiTitle"),
          body: [t("apiBody")],
          bullets: [t("apiFact1"), t("apiFact2"), t("apiFact3")],
        },
        { id: "kept", title: t("keptTitle"), body: [t("keptBody")] },
        { id: "contact", title: t("contactTitle"), body: [t("contactBody")] },
      ]}
    />
  );
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}
