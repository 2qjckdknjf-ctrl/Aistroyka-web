import en from "@/messages/en.json";
import es from "@/messages/es.json";
import it from "@/messages/it.json";
import ru from "@/messages/ru.json";
import { resolveClientLocale, type UiLocale } from "@/lib/i18n/client-locale";

const DETAIL_MESSAGES = {
  en: en.dashboardDetail,
  ru: ru.dashboardDetail,
  es: es.dashboardDetail,
  it: it.dashboardDetail,
} as const;

type DetailKey = keyof typeof en.dashboardDetail;

const ADMIN_AI_ERROR_KEY: Record<string, DetailKey> = {
  "Admin AI endpoint not configured": "adminAiEndpointNotConfigured",
  "getAuthToken required": "adminAiAuthTokenRequired",
  Unauthorized: "adminAiUnauthorized",
  Forbidden: "adminAiForbidden",
  "JWT expired": "adminAiUnauthorized",
  "Invalid JWT": "adminAiUnauthorized",
};

function detailText(locale: UiLocale, key: DetailKey): string {
  const value = DETAIL_MESSAGES[locale][key];
  if (typeof value === "string") return value;
  const fallback = DETAIL_MESSAGES.en[key];
  return typeof fallback === "string" ? fallback : "";
}

/** Localize known Admin AI client/Edge errors; unknown backend text falls back to a generic load error. */
export function localizeAdminAiApiMessage(
  raw: string | undefined,
  locale: UiLocale = resolveClientLocale(),
  status?: number
): string {
  if (status === 401) return detailText(locale, "adminAiUnauthorized");
  if (status === 403) return detailText(locale, "adminAiForbidden");
  if (raw == null || raw.trim() === "") return detailText(locale, "adminAiLoadFailed");
  const key = ADMIN_AI_ERROR_KEY[raw];
  if (key) return detailText(locale, key);
  return detailText(locale, "adminAiLoadFailed");
}
