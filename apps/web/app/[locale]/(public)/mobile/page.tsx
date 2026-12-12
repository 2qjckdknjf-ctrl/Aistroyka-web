import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { publicPageMetadata } from "@/lib/seo/public-page-metadata";
import { routing } from "@/i18n/routing";
import { SimpleMarketingPage } from "@/components/public/v43";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "public.mobile" });
  return publicPageMetadata({
    locale,
    pathAfterLocale: "/mobile",
    title: t("title"),
    description: t("metaDescription"),
  });
}

export default async function MobilePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("public.mobile");
  const tV41 = await getTranslations("public.v41");

  const sections = ["managerApp", "workerApp", "fieldReporting", "fastWorkflows"] as const;

  return (
    <SimpleMarketingPage title={t("title")} lead={t("metaDescription")} primaryLabel={tV41("launchPilot")}>
      <section className="v41-page v41-section v43-module-grid">
        {sections.map((key) => (
          <article key={key} className="v43-plan-card v41-glass">
            <h2>{t(key)}</h2>
            <p>{t(`${key}Desc`)}</p>
          </article>
        ))}
      </section>
    </SimpleMarketingPage>
  );
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}
