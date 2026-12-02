import { describe, expect, it } from "vitest";
import {
  apexRedirectUrlFromWww,
  localePrefixRedirectFromBrokenNotFound,
  localePrefixRedirectUrl,
  needsLocalePrefixRedirect,
  resolvePreferredPublicLocale,
} from "./public-host-redirect";

describe("apexRedirectUrlFromWww", () => {
  it("redirects www host to apex preserving path and query", () => {
    expect(
      apexRedirectUrlFromWww({
        host: "www.aistroyka.ai",
        href: "https://www.aistroyka.ai/ru/features?utm=1",
      })
    ).toBe("https://aistroyka.ai/ru/features?utm=1");
  });

  it("ignores apex, staging, and admin hosts", () => {
    expect(
      apexRedirectUrlFromWww({ host: "aistroyka.ai", href: "https://aistroyka.ai/ru" })
    ).toBeNull();
    expect(
      apexRedirectUrlFromWww({
        host: "staging.aistroyka.ai",
        href: "https://staging.aistroyka.ai/ru",
      })
    ).toBeNull();
    expect(
      apexRedirectUrlFromWww({
        host: "admin.aistroyka.ai",
        href: "https://admin.aistroyka.ai/ru/platform-admin",
      })
    ).toBeNull();
  });
});

describe("needsLocalePrefixRedirect / localePrefixRedirectUrl", () => {
  it("requires redirect for locale-less marketing paths", () => {
    expect(needsLocalePrefixRedirect("/features")).toBe(true);
    expect(
      localePrefixRedirectUrl({
        requestHref: "https://aistroyka.ai/features?x=1",
        pathname: "/features",
        search: "?x=1",
        locale: "ru",
      })
    ).toBe("https://aistroyka.ai/ru/features?x=1");
  });

  it("skips root, locale-prefixed, sitemap/robots, and asset paths", () => {
    expect(needsLocalePrefixRedirect("/")).toBe(false);
    expect(needsLocalePrefixRedirect("/ru/features")).toBe(false);
    expect(needsLocalePrefixRedirect("/sitemap.xml")).toBe(false);
    expect(needsLocalePrefixRedirect("/robots.txt")).toBe(false);
    expect(needsLocalePrefixRedirect("/brand/logo.png")).toBe(false);
    expect(
      localePrefixRedirectUrl({
        requestHref: "https://aistroyka.ai/sitemap.xml",
        pathname: "/sitemap.xml",
        search: "",
        locale: "ru",
      })
    ).toBeNull();
  });
});

describe("resolvePreferredPublicLocale", () => {
  const locales = ["ru", "en", "es", "it"] as const;
  it("prefers NEXT_LOCALE cookie then Accept-Language then default", () => {
    expect(
      resolvePreferredPublicLocale({
        cookieHeader: "NEXT_LOCALE=en; Path=/",
        acceptLanguage: "ru",
        locales,
        defaultLocale: "ru",
      })
    ).toBe("en");
    expect(
      resolvePreferredPublicLocale({
        cookieHeader: null,
        acceptLanguage: "it-IT,it;q=0.9",
        locales,
        defaultLocale: "ru",
      })
    ).toBe("it");
    expect(
      resolvePreferredPublicLocale({
        cookieHeader: null,
        acceptLanguage: null,
        locales,
        defaultLocale: "ru",
      })
    ).toBe("ru");
  });
});

describe("localePrefixRedirectFromBrokenNotFound", () => {
  it("promotes 404 + locale Location to absolute redirect URL", () => {
    expect(
      localePrefixRedirectFromBrokenNotFound({
        status: 404,
        location: "/ru/features",
        requestHref: "https://aistroyka.ai/features",
      })
    ).toBe("https://aistroyka.ai/ru/features");
  });

  it("ignores non-404, missing location, and non-locale locations", () => {
    expect(
      localePrefixRedirectFromBrokenNotFound({
        status: 200,
        location: "/ru/features",
        requestHref: "https://aistroyka.ai/features",
      })
    ).toBeNull();
    expect(
      localePrefixRedirectFromBrokenNotFound({
        status: 404,
        location: "//evil.example/ru",
        requestHref: "https://aistroyka.ai/features",
      })
    ).toBeNull();
  });
});
