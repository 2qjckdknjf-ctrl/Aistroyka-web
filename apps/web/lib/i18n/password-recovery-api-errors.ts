import { isAuthLocale, type AuthLocale } from "@/lib/auth/password-recovery";
import { routing } from "@/i18n/routing";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import it from "@/messages/it.json";
import ru from "@/messages/ru.json";

const AUTH_MESSAGES = {
  en: en.auth,
  ru: ru.auth,
  es: es.auth,
  it: it.auth,
} as const;

type AuthKey = keyof typeof en.auth;

const RECOVERY_ERROR_KEY: Record<string, AuthKey> = {
  "A valid email is required.": "forgotPasswordEmailRequired",
  "Invalid JSON body.": "recoveryInvalidBody",
  "Supabase env missing.": "defaultError",
  "Unable to send reset email. Please try again later.": "forgotPasswordSendFailed",
  "Password must be at least 8 characters.": "passwordTooShort",
  "Passwords do not match.": "passwordsDoNotMatch",
  "Invalid or expired reset link.": "invalidOrExpiredResetLink",
  "Too many requests from this IP.": "recoveryIpRateLimited",
  "Tenant rate limit exceeded. Try again later.": "recoveryRateLimited",
};

function isRecoveryLocale(value: string | undefined): value is AuthLocale {
  return !!value && isAuthLocale(value);
}

/** Resolve recovery locale from body, URL, Referer path, cookie, then product default. */
export function resolvePasswordRecoveryLocale(request: Request, bodyLocale?: string): AuthLocale {
  if (isRecoveryLocale(bodyLocale)) return bodyLocale;

  const url = new URL(request.url);
  const fromQuery = url.searchParams.get("locale")?.toLowerCase().split("-")[0];
  if (isRecoveryLocale(fromQuery)) return fromQuery;

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const pathLocale = new URL(referer).pathname.split("/").filter(Boolean)[0]?.toLowerCase();
      if (isRecoveryLocale(pathLocale)) return pathLocale;
    } catch {
      // Ignore malformed Referer values.
    }
  }

  const cookie = request.headers.get("cookie") ?? "";
  const cookieMatch = /(?:^|;\s*)NEXT_LOCALE=([a-z]{2})\b/i.exec(cookie);
  const fromCookie = cookieMatch?.[1]?.toLowerCase();
  if (isRecoveryLocale(fromCookie)) return fromCookie;

  return routing.defaultLocale as AuthLocale;
}

function authText(locale: AuthLocale, key: AuthKey): string {
  const value = AUTH_MESSAGES[locale][key];
  return typeof value === "string" ? value : AUTH_MESSAGES.en[key];
}

/** Localize known password-recovery API messages; unknown backend text falls back to the generic error. */
export function localizePasswordRecoveryApiMessage(raw: string | undefined, locale: AuthLocale): string {
  if (raw == null || raw.trim() === "") return authText(locale, "defaultError");
  const key = RECOVERY_ERROR_KEY[raw];
  if (key) return authText(locale, key);
  return authText(locale, "defaultError");
}
