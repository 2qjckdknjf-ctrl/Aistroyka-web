import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/app-url", () => ({
  getAppUrl: () => "https://aistroyka.ai",
}));

vi.mock("@/i18n/routing", () => ({
  routing: {
    locales: ["ru", "en", "es", "it"],
    defaultLocale: "ru",
  },
}));

import { publicPageMetadata } from "./public-page-metadata";

describe("publicPageMetadata", () => {
  it("emits self-canonical for nested marketing paths", () => {
    const meta = publicPageMetadata({
      locale: "ru",
      pathAfterLocale: "/features",
      title: "Features",
      description: "Lead",
    });
    expect(meta.alternates?.canonical).toBe("https://aistroyka.ai/ru/features");
    expect(meta.alternates?.languages).toMatchObject({
      ru: "https://aistroyka.ai/ru/features",
      en: "https://aistroyka.ai/en/features",
      "x-default": "https://aistroyka.ai/ru/features",
    });
    expect(meta.openGraph?.url).toBe("https://aistroyka.ai/ru/features");
  });

  it("keeps locale home self-canonical", () => {
    const meta = publicPageMetadata({
      locale: "en",
      pathAfterLocale: "",
      title: { absolute: "Home" },
      description: "Home lead",
    });
    expect(meta.alternates?.canonical).toBe("https://aistroyka.ai/en");
    expect(meta.openGraph?.url).toBe("https://aistroyka.ai/en");
  });

  it("supports nested docs paths", () => {
    const meta = publicPageMetadata({
      locale: "it",
      pathAfterLocale: "/docs/getting-started",
    });
    expect(meta.alternates?.canonical).toBe("https://aistroyka.ai/it/docs/getting-started");
  });
});
