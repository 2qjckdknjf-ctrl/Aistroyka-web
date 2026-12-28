import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { publicPageMetadata } from "@/lib/seo/public-page-metadata";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { SimpleMarketingPage } from "@/components/public/v43";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "public.support" });
  return publicPageMetadata({
    locale,
    pathAfterLocale: "/support",
    title: t("title"),
    description: t("metaDescription") ,
  });
}

export default async function SupportPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("public.support");
  const tNav = await getTranslations("public.nav");

  return (
    <SimpleMarketingPage
      title={t("title")}
      lead={t("body")}
      primaryLabel={tNav("contactUs")}
      primaryHref="/contact"
    >
      <section className="v41-page v41-section">
        <article className="v43-callout v41-glass">
          <a className="v41-btn v41-btn-primary" href="mailto:support@aistroyka.ai">
            {t("emailLabel")}
          </a>
          <p className="break-all">support@aistroyka.ai</p>
          <p>{t("emailBody")}</p>
          <p>
            <Link href="/account-deletion">{t("accountDeletionLink")}</Link>
          </p>
        </article>
      </section>
    </SimpleMarketingPage>
  );
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}
