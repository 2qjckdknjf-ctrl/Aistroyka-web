/** Canonical public product host (apex). www must 301 here for crawl consolidation. */
export const PUBLIC_CANONICAL_HOST = "aistroyka.ai";

const WWW_PUBLIC_HOST = `www.${PUBLIC_CANONICAL_HOST}`;

const LOCALE_PREFIX = /^\/(ru|en|es|it)(\/|$)/;

const LOCALE_REDIRECT_EXEMPT = new Set([
  "/sitemap.xml",
  "/robots.txt",
  "/favicon.ico",
  "/favicon-32x32.png",
  "/apple-touch-icon.png",
]);

/**
 * Returns an absolute https URL on the canonical apex host when the request
 * is for www.aistroyka.ai. Preserves path, query, and hash. Staging/admin/
 * localhost are untouched (caller only invokes for public www).
 */
export function apexRedirectUrlFromWww(input: {
  host: string | null | undefined;
  href: string;
}): string | null {
  const host = (input.host ?? "").split(":")[0]?.toLowerCase() ?? "";
  if (host !== WWW_PUBLIC_HOST) return null;
  const url = new URL(input.href);
  // Hard allowlist: only the product apex host (never echo attacker-controlled host).
  return `https://${PUBLIC_CANONICAL_HOST}${url.pathname}${url.search}${url.hash}`;
}

export function resolvePreferredPublicLocale(input: {
  cookieHeader: string | null | undefined;
  acceptLanguage: string | null | undefined;
  locales: readonly string[];
  defaultLocale: string;
}): string {
  const cookieMatch = /(?:^|;\s*)NEXT_LOCALE=([a-z]{2})\b/i.exec(input.cookieHeader ?? "");
  const fromCookie = cookieMatch?.[1]?.toLowerCase();
  if (fromCookie && input.locales.includes(fromCookie)) return fromCookie;

  const raw = (input.acceptLanguage ?? "").toLowerCase();
  for (const part of raw.split(",")) {
    const tag = part.trim().split(";")[0]?.trim() ?? "";
    if (!tag) continue;
    const primary = tag.split("-")[0] ?? "";
    if (input.locales.includes(tag)) return tag;
    if (input.locales.includes(primary)) return primary;
  }
  return input.defaultLocale;
}

/** True when pathname should get an explicit /{locale} prefix redirect. */
export function needsLocalePrefixRedirect(pathname: string): boolean {
  if (!pathname || pathname === "/") return false;
  if (LOCALE_PREFIX.test(pathname)) return false;
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return false;
  if (pathname.startsWith("/.well-known/")) return false;
  if (LOCALE_REDIRECT_EXEMPT.has(pathname)) return false;
  // Static/asset-like paths (IndexNow key .txt, images, etc.)
  if (/\.[a-z0-9]{1,8}$/i.test(pathname)) return false;
  return true;
}

/**
 * Build same-origin locale-prefixed redirect URL for locale-less page paths.
 * OpenNext/next-intl often fails to emit a real 3xx for these (404 + Location).
 */
export function localePrefixRedirectUrl(input: {
  requestHref: string;
  pathname: string;
  search: string;
  locale: string;
}): string | null {
  if (!needsLocalePrefixRedirect(input.pathname)) return null;
  if (!/^[a-z]{2}$/.test(input.locale)) return null;
  const requestUrl = new URL(input.requestHref);
  const destPath = `/${input.locale}${input.pathname}`;
  const dest = new URL(`${destPath}${input.search}`, requestUrl.origin);
  if (dest.origin !== requestUrl.origin) return null;
  return dest.toString();
}

const LOCALE_LOCATION = /^\/(ru|en|es|it)(\/|$)/;

/**
 * Belt-and-suspenders: if a response still arrives as 404 + locale Location,
 * promote to a real redirect URL (same-origin only).
 */
export function localePrefixRedirectFromBrokenNotFound(input: {
  status: number;
  location: string | null;
  requestHref: string;
}): string | null {
  if (input.status !== 404) return null;
  const location = input.location?.trim() ?? "";
  if (!location.startsWith("/") || location.startsWith("//")) return null;
  if (!LOCALE_LOCATION.test(location)) return null;
  const requestUrl = new URL(input.requestHref);
  const dest = new URL(location, requestUrl.origin);
  if (dest.origin !== requestUrl.origin) return null;
  return dest.toString();
}
