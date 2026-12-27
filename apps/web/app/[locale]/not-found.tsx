import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function LocaleNotFound() {
  const t = await getTranslations("common");
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-5 px-4">
      <h1 className="text-xl font-bold text-aistroyka-text-primary">{t("pageNotFound")}</h1>
      <p className="text-center text-aistroyka-text-secondary">{t("pageNotFoundHint")}</p>
      <Link href="/" className="btn-primary">
        {t("goHome")}
      </Link>
    </div>
  );
}
