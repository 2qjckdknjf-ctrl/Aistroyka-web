import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const __dirname = dirname(fileURLToPath(import.meta.url));
const webRoot = join(__dirname, "../..");

const CABINET_SERVER_PAGES = [
  "app/[locale]/(dashboard)/team/page.tsx",
  "app/[locale]/(dashboard)/projects/new/page.tsx",
  "app/[locale]/(dashboard)/portfolio/page.tsx",
  "app/[locale]/(dashboard)/dashboard/reports/page.tsx",
  "app/[locale]/(dashboard)/admin/page.tsx",
  "app/[locale]/(dashboard)/admin/trust/page.tsx",
  "app/[locale]/(dashboard)/admin/system/page.tsx",
  "app/[locale]/(dashboard)/admin/push/page.tsx",
  "app/[locale]/(dashboard)/admin/jobs/page.tsx",
  "app/[locale]/(dashboard)/admin/governance/page.tsx",
  "app/[locale]/(dashboard)/admin/ai/guide/page.tsx",
];

describe("cabinet server pages bind request locale", () => {
  it("calls bindRequestLocale before getTranslations", () => {
    for (const rel of CABINET_SERVER_PAGES) {
      const src = readFileSync(join(webRoot, rel), "utf8");
      expect(src, rel).toContain("await bindRequestLocale(params)");
      expect(src.indexOf("await bindRequestLocale(params)"), rel).toBeLessThan(
        src.indexOf("await getTranslations(")
      );
    }
  });
});
