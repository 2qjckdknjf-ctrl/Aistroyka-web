/** Canonical public product host (apex). www must 301 here for crawl consolidation. */
export const PUBLIC_CANONICAL_HOST = "aistroyka.ai";

const WWW_PUBLIC_HOST = `www.${PUBLIC_CANONICAL_HOST}`;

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

const LOCALE_LOCATION = /^\/(ru|en|es|it)(\/|$)/;

/**
 * next-intl + OpenNext sometimes emits status 404 with a Location pointing at
 * the locale-prefixed URL (clients do not follow Location on 404). Promote
 * those to a real redirect so crawlers consolidate on /{locale}/...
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
  // Same-origin only: rebuild from request origin + relative locale path.
  // Path-absolute Location values do not inherit the request query.
  const dest = new URL(location, requestUrl.origin);
  if (dest.origin !== requestUrl.origin) return null;
  if (dest.search || !requestUrl.search) return dest.toString();
  return `${dest.origin}${dest.pathname}${requestUrl.search}${dest.hash}`;
}
