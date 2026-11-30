import { describe, expect, it } from "vitest";
import {
  apexRedirectUrlFromWww,
  localePrefixRedirectFromBrokenNotFound,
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

  it("keeps the request query when Location is path-only", () => {
    expect(
      localePrefixRedirectFromBrokenNotFound({
        status: 404,
        location: "/ru/features",
        requestHref: "https://aistroyka.ai/features?utm=1",
      })
    ).toBe("https://aistroyka.ai/ru/features?utm=1");
    expect(
      localePrefixRedirectFromBrokenNotFound({
        status: 404,
        location: "/ru/login",
        requestHref: "https://aistroyka.ai/login?next=%2Fdashboard",
      })
    ).toBe("https://aistroyka.ai/ru/login?next=%2Fdashboard");
  });

  it("keeps a query already present on Location", () => {
    expect(
      localePrefixRedirectFromBrokenNotFound({
        status: 404,
        location: "/ru/features?from=intl",
        requestHref: "https://aistroyka.ai/features?utm=1",
      })
    ).toBe("https://aistroyka.ai/ru/features?from=intl");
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
        location: null,
        requestHref: "https://aistroyka.ai/features",
      })
    ).toBeNull();
    expect(
      localePrefixRedirectFromBrokenNotFound({
        status: 404,
        location: "/dashboard",
        requestHref: "https://aistroyka.ai/dashboard",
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
