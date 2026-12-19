const APP_LOCALES = ["en", "ru", "es", "it"] as const;

export function normalizeUiLocale(locale: string | null | undefined): string {
  if (locale && (APP_LOCALES as readonly string[]).includes(locale)) return locale;
  return "en";
}

function toDate(value: string | Date): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const raw = value.trim();
  if (!raw) return null;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatLocaleDate(
  value: string | Date,
  locale: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = toDate(value);
  if (!date) return "—";
  return date.toLocaleDateString(normalizeUiLocale(locale), options);
}

export function formatLocaleDateTime(
  value: string | Date,
  locale: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = toDate(value);
  if (!date) return "—";
  return date.toLocaleString(normalizeUiLocale(locale), options);
}

export function formatLocaleNumber(
  value: number,
  locale: string,
  options?: Intl.NumberFormatOptions,
): string {
  return value.toLocaleString(normalizeUiLocale(locale), options);
}
