import { createElement, type AnchorHTMLAttributes, type ReactNode } from "react";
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
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children?: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));
vi.mock("@/components/public/v43", async () => ({
  SimpleMarketingPage: (await import("@/components/public/v43/SimpleMarketingPage")).SimpleMarketingPage,
}));

import { getTranslations } from "next-intl/server";
import SupportPage from "./page";

describe("public support route", () => {
  it("exists as a locale public page and is listed for the sitemap", () => {
    const pagePath = resolve(process.cwd(), "app/[locale]/(public)/support/page.tsx");
    expect(existsSync(pagePath)).toBe(true);
    expect(readFileSync(pagePath, "utf8")).toContain("mailto:support@aistroyka.ai");
    expect(PUBLIC_SITEMAP_PATHS).toContain("/support");
  });

  it.each(routing.locales)("renders a direct support email and deletion link for signed-out %s viewers", async (locale) => {
    const messages = locales[locale];
    vi.mocked(getTranslations).mockImplementation((namespace: unknown) => {
      const dict =
        namespace === "public.support"
          ? messages.public.support
          : messages.public.nav;
      return Promise.resolve(((key: string) => (dict as Record<string, string>)[key]) as never);
    });
    const markup = renderToStaticMarkup(await SupportPage({ params: Promise.resolve({ locale }) }));
    expect(markup).toContain("mailto:support@aistroyka.ai");
    expect(markup).toContain('<p class="break-all">support@aistroyka.ai</p>');
    expect(markup).toContain(messages.public.support.emailLabel);
    expect(markup).toContain('href="/account-deletion"');
    expect(markup).toContain(messages.public.support.accountDeletionLink);
  });

  it("keeps support copy aligned across locales", () => {
    const keys = Object.keys(en.public.support).sort();
    for (const locale of routing.locales) {
      const messages = locales[locale];
      expect(Object.keys(messages.public.support).sort()).toEqual(keys);
      expect(messages.public.support.emailLabel.length).toBeGreaterThan(0);
      expect(messages.public.support.accountDeletionLink.length).toBeGreaterThan(0);
    }
  });
});
