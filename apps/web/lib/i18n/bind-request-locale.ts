import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";

/** Bind next-intl to the URL locale before any `getTranslations()` call. */
export async function bindRequestLocale(
  params: Promise<{ locale: string }>
): Promise<(typeof routing.locales)[number]> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return locale;
}
