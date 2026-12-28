import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { routing } from "@/i18n/routing";
import { PUBLIC_SITEMAP_PATHS } from "@/lib/seo/public-paths";
import en from "@/messages/en.json";
import ru from "@/messages/ru.json";
import es from "@/messages/es.json";
import itMessages from "@/messages/it.json";

const locales = { en, ru, es, it: itMessages } as const;
vi.mock("next-intl/server", () => ({
  setRequestLocale: vi.fn(),
  getTranslations: vi.fn(),
}));
vi.mock("@/components/public/v43", async () => ({
  LegalDocument: (await import("@/components/public/v43/LegalDocument")).LegalDocument,
}));
import { getTranslations } from "next-intl/server";
import AccountDeletionPage from "./page";

describe("public account deletion route", () => {
  it("exists as a locale public page and is listed for the sitemap", () => {
    const pagePath = resolve(process.cwd(), "app/[locale]/(public)/account-deletion/page.tsx");
    expect(existsSync(pagePath)).toBe(true);
    expect(readFileSync(pagePath, "utf8")).toContain('pathAfterLocale: "/account-deletion"');
    expect(PUBLIC_SITEMAP_PATHS).toContain("/account-deletion");
    expect([...routing.locales]).toEqual(["ru", "en", "es", "it"]);
  });

  it.each(routing.locales)("renders a direct account request path for signed-out %s viewers", async (locale) => {
    const messages = locales[locale];
    vi.mocked(getTranslations).mockImplementation((namespace: any) => {
      const dict = namespace === "public.accountDeletion" ? messages.public.accountDeletion : messages.public.v43.legal;
      return Promise.resolve(((key: string) => (dict as Record<string, string>)[key]) as any);
    });
    const markup = renderToStaticMarkup(await AccountDeletionPage({ params: Promise.resolve({ locale }) }));
    expect(markup).toContain("mailto:support@aistroyka.ai?subject=" + encodeURIComponent(messages.public.accountDeletion.requestSubject));
    expect(markup).toContain(messages.public.accountDeletion.requestLabel);
    expect(markup).toContain('<p class="break-all">support@aistroyka.ai</p>');
    expect(markup.indexOf("mailto:support@aistroyka.ai")).toBeLessThan(markup.indexOf('id="android"'));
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
      expect(messages.public.accountDeletion.androidBody.toLowerCase()).not.toContain("do not yet include an in-app delete");
      expect(messages.public.accountDeletion.summary2.toLowerCase()).not.toContain("android currently uses sign-out");
    }
  });
});
