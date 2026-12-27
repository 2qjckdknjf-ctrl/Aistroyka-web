import { getTranslations } from "next-intl/server";
import { bindRequestLocale } from "@/lib/i18n/bind-request-locale";
import { TelegramLoginWidget } from "@/components/auth/TelegramLoginWidget";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function TelegramStartPage({ params, searchParams }: Props) {
  const locale = await bindRequestLocale(params);
  const t = await getTranslations({ locale, namespace: "auth" });
  const query = (await searchParams) ?? {};
  const next = typeof query.next === "string" ? query.next : "/dashboard";
  const botUsername =
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.replace(/^@/, "").trim() ||
    process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "").trim() ||
    null;

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md items-center px-aistroyka-4 py-aistroyka-8">
      <div className="w-full rounded-[var(--aistroyka-radius-card)] border border-aistroyka-border-subtle bg-aistroyka-surface p-6">
        <h1 className="text-aistroyka-title2 font-bold text-aistroyka-text-primary">
          {t("continueWithTelegram")}
        </h1>
        <p className="mt-2 text-sm text-aistroyka-text-secondary">{t("telegramLoginSubhint")}</p>
        <div className="mt-5">
          <TelegramLoginWidget botUsername={botUsername} nextPath={next} />
        </div>
      </div>
    </div>
  );
}
