import { routing } from "@/i18n/routing";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import it from "@/messages/it.json";
import ru from "@/messages/ru.json";

const LOCALES = routing.locales as readonly string[];
const AUTH_MESSAGES = {
  en: en.auth,
  ru: ru.auth,
  es: es.auth,
  it: it.auth,
} as const;

type LoginLocale = keyof typeof AUTH_MESSAGES;
type AuthKey = keyof typeof en.auth;

const LOGIN_ERROR_KEY: Record<string, AuthKey> = {
  "Invalid login credentials": "invalidCredentials",
  "Invalid credentials": "invalidCredentials",
  "Email not confirmed": "emailNotConfirmed",
  "Email and password are required.": "loginEmailPasswordRequired",
  "Invalid JSON body.": "loginInvalidBody",
  "Supabase env missing. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.": "defaultError",
  "Request timed out.": "requestTimedOutShort",
  "Too many requests from this IP.": "loginIpRateLimited",
  "Tenant rate limit exceeded. Try again later.": "loginRateLimited",
};

function isLoginLocale(value: string | undefined): value is LoginLocale {
  return !!value && LOCALES.includes(value) && value in AUTH_MESSAGES;
}

/** Resolve login locale from URL, Referer path, cookie, then product default. */
export function resolveLoginLocale(request: Request): LoginLocale {
  const url = new URL(request.url);
  const fromQuery = url.searchParams.get("locale")?.toLowerCase().split("-")[0];
  if (isLoginLocale(fromQuery)) return fromQuery;

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const pathLocale = new URL(referer).pathname.split("/").filter(Boolean)[0]?.toLowerCase();
      if (isLoginLocale(pathLocale)) return pathLocale;
    } catch {
      // Ignore malformed Referer values.
    }
  }

  const cookie = request.headers.get("cookie") ?? "";
  const cookieMatch = /(?:^|;\s*)NEXT_LOCALE=([a-z]{2})\b/i.exec(cookie);
  const fromCookie = cookieMatch?.[1]?.toLowerCase();
  if (isLoginLocale(fromCookie)) return fromCookie;

  const headerLocale = request.headers.get("x-next-intl-locale")?.toLowerCase().split("-")[0];
  if (isLoginLocale(headerLocale)) return headerLocale;

  return routing.defaultLocale as LoginLocale;
}

function authText(locale: LoginLocale, key: AuthKey): string {
  const value = AUTH_MESSAGES[locale][key];
  return typeof value === "string" ? value : AUTH_MESSAGES.en[key];
}

/** Localize known login API messages; unknown auth text falls back to the generic error. */
export function localizeLoginApiMessage(raw: string | undefined, locale: LoginLocale): string {
  if (raw == null || raw.trim() === "") return authText(locale, "defaultError");
  if (/^Login timed out after \d+ms$/.test(raw) || raw.toLowerCase().includes("timed out")) {
    return authText(locale, "requestTimedOutShort");
  }
  const lower = raw.toLowerCase();
  if (lower.includes("email not confirmed") || lower.includes("confirm your email")) {
    return authText(locale, "emailNotConfirmed");
  }
  if (lower.includes("invalid") && (lower.includes("credentials") || lower.includes("login"))) {
    return authText(locale, "invalidCredentials");
  }
  const key = LOGIN_ERROR_KEY[raw];
  if (key) return authText(locale, key);
  return authText(locale, "defaultError");
}
