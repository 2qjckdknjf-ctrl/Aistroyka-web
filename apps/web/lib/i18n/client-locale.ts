import { routing } from "@/i18n/routing";

export type UiLocale = (typeof routing.locales)[number];

export function isUiLocale(value: string | undefined | null): value is UiLocale {
  return !!value && (routing.locales as readonly string[]).includes(value);
}

/** Resolve UI locale from the URL path, document lang, cookie, then product default. */
export function resolveClientLocale(explicit?: string | null): UiLocale {
  if (isUiLocale(explicit)) return explicit;

  if (typeof window !== "undefined") {
    const pathLocale = window.location.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
    if (isUiLocale(pathLocale)) return pathLocale;

    const htmlLang = document.documentElement.lang?.toLowerCase().split("-")[0];
    if (isUiLocale(htmlLang)) return htmlLang;

    const cookieMatch = /(?:^|;\s*)NEXT_LOCALE=([a-z]{2})\b/i.exec(document.cookie);
    const fromCookie = cookieMatch?.[1]?.toLowerCase();
    if (isUiLocale(fromCookie)) return fromCookie;
  }

  return routing.defaultLocale;
}
