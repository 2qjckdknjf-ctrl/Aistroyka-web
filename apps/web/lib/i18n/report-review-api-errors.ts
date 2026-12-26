import en from "@/messages/en.json";
import es from "@/messages/es.json";
import it from "@/messages/it.json";
import ru from "@/messages/ru.json";

export type UiLocale = "en" | "ru" | "es" | "it";

const MESSAGES: Record<UiLocale, typeof en.dashboardDetail> = {
  en: en.dashboardDetail,
  ru: ru.dashboardDetail,
  es: es.dashboardDetail,
  it: it.dashboardDetail,
};

function normalizeLocale(locale: string | null | undefined): UiLocale {
  if (locale === "en" || locale === "es" || locale === "it" || locale === "ru") {
    return locale;
  }
  return "ru";
}

function detailText(locale: UiLocale, key: keyof typeof en.dashboardDetail, fallback: string): string {
  const value = MESSAGES[locale][key];
  return typeof value === "string" && value.trim() !== "" ? value : fallback;
}

function contains(raw: string, needle: string): boolean {
  return raw.toLowerCase().includes(needle.toLowerCase());
}

/**
 * Map known PATCH /api/v1/reports/:id English errors to dashboardDetail copy.
 * Unknown/localized API text is preserved.
 */
export function localizeReportReviewApiMessage(
  raw: string | undefined,
  locale: string | null | undefined = "ru",
): string {
  const uiLocale = normalizeLocale(locale);
  const text = (raw ?? "").trim();
  if (text === "") {
    return detailText(uiLocale, "failed", "Failed");
  }
  if (text === "Insufficient rights" || contains(text, "Insufficient rights")) {
    return detailText(uiLocale, "reportReviewInsufficientRights", "You do not have permission to review this report.");
  }
  if (text === "Report not found or not in submitted status") {
    return detailText(
      uiLocale,
      "reportReviewNotFoundOrNotSubmitted",
      "Report not found or not in submitted status.",
    );
  }
  if (text === "Manager note is required when rejecting or requesting changes") {
    return detailText(
      uiLocale,
      "reportReviewNoteRequired",
      "A manager note is required when rejecting or requesting changes.",
    );
  }
  if (text === "status required: one of approved, rejected, changes_requested") {
    return detailText(
      uiLocale,
      "reportReviewInvalidStatus",
      "Choose approve, reject, or request changes.",
    );
  }
  if (text === "Tenant and user required") {
    return detailText(uiLocale, "reportReviewAuthRequired", "Sign in with a tenant account to review reports.");
  }
  if (text === "Invalid JSON") {
    return detailText(uiLocale, "reportReviewInvalidJson", "The review request was invalid. Try again.");
  }
  if (text === "Missing id") {
    return detailText(uiLocale, "reportReviewMissingId", "Report id is missing.");
  }
  return text;
}
