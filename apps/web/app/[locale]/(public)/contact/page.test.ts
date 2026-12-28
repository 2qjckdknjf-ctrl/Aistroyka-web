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

describe("public contact route", () => {
  it("exposes the public support email without requiring the pilot form", () => {
    const pagePath = resolve(process.cwd(), "app/[locale]/(public)/contact/page.tsx");
    expect(existsSync(pagePath)).toBe(true);
    const source = readFileSync(pagePath, "utf8");
    expect(source).toContain('href="mailto:support@aistroyka.ai"');
    expect(source).toContain("support@aistroyka.ai");
    expect(PUBLIC_SITEMAP_PATHS).toContain("/contact");
  });

  it("keeps contact support-email copy aligned across locales", () => {
    const keys = Object.keys(en.public.v43.contact).sort();
    for (const locale of routing.locales) {
      const messages = locales[locale];
      expect(Object.keys(messages.public.v43.contact).sort()).toEqual(keys);
      expect(messages.public.v43.contact.emailLabel.length).toBeGreaterThan(0);
      expect(messages.public.v43.contact.emailBody.length).toBeGreaterThan(0);
    }
  });
});
