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

const REPORTS_EXPORT_ERROR_KEY: Record<string, DetailKey> = {
  "Insufficient rights": "reportsExportInsufficientRights",
  "Not found": "reportsExportNotFound",
  "Invalid status filter": "reportsExportInvalidStatus",
  "Invalid from date": "reportsExportInvalidFromDate",
  "Invalid to date": "reportsExportInvalidToDate",
  "Invalid range_days": "reportsExportInvalidRange",
  "Authentication required": "reportsExportAuthRequired",
  "User has no tenant membership": "reportsExportNoMembership",
  "Export failed": "exportProjectReportsFailed",
};

function detailText(locale: UiLocale, key: DetailKey): string {
  const value = DETAIL_MESSAGES[locale][key];
  if (typeof value === "string") return value;
  const fallback = DETAIL_MESSAGES.en[key];
  return typeof fallback === "string" ? fallback : "";
}

/** Localize known project reports export errors; unknown text falls back to the generic export failure. */
export function localizeReportsExportApiMessage(
  raw: string | undefined,
  locale: UiLocale = resolveClientLocale()
): string {
  if (raw == null || raw.trim() === "") return detailText(locale, "exportProjectReportsFailed");
  const key = REPORTS_EXPORT_ERROR_KEY[raw];
  if (key) return detailText(locale, key);
  return detailText(locale, "exportProjectReportsFailed");
}
