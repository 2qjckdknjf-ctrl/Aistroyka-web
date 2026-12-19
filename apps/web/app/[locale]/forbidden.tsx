import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function LocaleForbidden() {
  const t = await getTranslations("apiErrors");
  const tCommon = await getTranslations("common");
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-5 px-4">
      <h1 className="text-xl font-bold text-aistroyka-text-primary">{t("forbidden")}</h1>
      <Link href="/" className="btn-primary">
        {tCommon("goHome")}
      </Link>
    </div>
  );
}
