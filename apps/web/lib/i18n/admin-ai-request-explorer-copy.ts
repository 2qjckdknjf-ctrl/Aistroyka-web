import en from "@/messages/en.json";
import es from "@/messages/es.json";
import it from "@/messages/it.json";
import ru from "@/messages/ru.json";
import { isUiLocale, type UiLocale } from "@/lib/i18n/client-locale";

const MESSAGES: Record<UiLocale, typeof en.dashboardDetail> = {
  en: en.dashboardDetail,
  ru: ru.dashboardDetail,
  es: es.dashboardDetail,
  it: it.dashboardDetail,
};

export type AdminAiRequestExplorerKey =
  | "requestId"
  | "pasteRequestIdHint"
  | "noDataForRequest"
  | "checkIdOrTryAnother"
  | "llmLog"
  | "noLlmLogForRequest"
  | "retrievalLogs"
  | "chatMessagesByRequestId"
  | "enterRequestIdToLookup"
  | "mode"
  | "totalMs"
  | "tokensUsed"
  | "fallbackReason"
  | "errorCategory"
  | "groundednessPassed"
  | "injectionDetected"
  | "securityBlocked"
  | "retrievedCount"
  | "avgSimilarity"
  | "maxSimilarity"
  | "lowConfidence"
  | "yes"
  | "no";

export function adminAiRequestExplorerText(
  key: AdminAiRequestExplorerKey,
  locale: string | null | undefined = "ru",
): string {
  const uiLocale: UiLocale = isUiLocale(locale) ? locale : "ru";
  const value = MESSAGES[uiLocale][key];
  if (typeof value === "string" && value.trim() !== "") return value;
  const fallback = MESSAGES.en[key];
  return typeof fallback === "string" ? fallback : key;
}

export function adminAiRequestExplorerBoolean(
  value: boolean | null | undefined,
  locale: string | null | undefined = "ru",
): string {
  if (value == null) return "—";
  return value ? adminAiRequestExplorerText("yes", locale) : adminAiRequestExplorerText("no", locale);
}
