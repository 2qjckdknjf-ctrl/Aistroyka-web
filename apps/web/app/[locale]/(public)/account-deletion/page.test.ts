import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { routing } from "@/i18n/routing";
import { PUBLIC_SITEMAP_PATHS } from "@/lib/seo/public-paths";
import en from "@/messages/en.json";
import ru from "@/messages/ru.json";
import es from "@/messages/es.json";
import itMessages from "@/messages/it.json";

const locales = { en, ru, es, it: itMessages } as const;

describe("public account deletion route", () => {
  it("exists as a locale public page and is listed for the sitemap", () => {
    const pagePath = resolve(process.cwd(), "app/[locale]/(public)/account-deletion/page.tsx");
    expect(existsSync(pagePath)).toBe(true);
    expect(readFileSync(pagePath, "utf8")).toContain('pathAfterLocale: "/account-deletion"');
    expect(PUBLIC_SITEMAP_PATHS).toContain("/account-deletion");
    expect([...routing.locales]).toEqual(["ru", "en", "es", "it"]);
  });

  it("keeps account deletion and privacy copy aligned across locales", () => {
    const keys = Object.keys(en.public.accountDeletion).sort();
    for (const locale of routing.locales) {
      const messages = locales[locale];
      expect(Object.keys(messages.public.accountDeletion).sort()).toEqual(keys);
      expect(messages.public.nav.accountDeletion.length).toBeGreaterThan(0);
      expect(messages.public.privacy.updatedOn.length).toBeGreaterThan(0);
      expect(messages.public.privacy.placeholderStrong.toLowerCase()).not.toContain("draft — pending");
      expect(messages.public.privacy.placeholderStrong.toLowerCase()).not.toContain("черновик");
    }
  });
});
