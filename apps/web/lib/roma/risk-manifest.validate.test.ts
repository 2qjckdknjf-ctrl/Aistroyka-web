import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateCategoryCase,
  mapModelRiskCategories,
  parseRiskManifest,
  validateRiskManifest,
} from "./risk-manifest.validate";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/risk_manifest.REQ-PILOT-AUTH-001.json");

describe("validateRiskManifest (ROMA-1202-03)", () => {
  it("accepts the pilot auth fixture", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    const parsed = parseRiskManifest(raw);
    expect("manifest" in parsed).toBe(true);
    const result = validateRiskManifest(raw);
    expect(result.ok).toBe(true);
    expect(result.rule_hits).toContain("risk_manifest_ok");
  });

  it("rejects score/tier mismatch (RM-V01)", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    raw.modules[0].risk_score = 50;
    raw.modules[0].risk_tier = "RT-Critical";
    const result = validateRiskManifest(raw);
    expect(result.ok).toBe(false);
    expect(result.rule_hits).toContain("RM-V01");
  });

  it("requires r0_modules when any module is R0 (RM-V03)", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    raw.modules[0].risk_class = "R0";
    raw.r0_modules = [];
    const result = validateRiskManifest(raw);
    expect(result.ok).toBe(false);
    expect(result.rule_hits).toContain("RM-V03");
  });

  it("rejects ADVISORY blocking for critical modules (RM-V04)", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    raw.modules[0].blocking_policy = "ADVISORY";
    const result = validateRiskManifest(raw);
    expect(result.ok).toBe(false);
    expect(result.rule_hits).toContain("RM-V04");
  });

  it("maps ModelRiskBench categories without installing vendor harness", () => {
    const cats = mapModelRiskCategories();
    expect(cats).toHaveLength(5);
    expect(cats.filter((c) => c.applicable)).toHaveLength(4);
    expect(cats.find((c) => c.category === "bias")?.applicable).toBe(false);
  });

  it("forbidden cyber_misuse must deny; missing evidence must not PASS", () => {
    expect(evaluateCategoryCase("cyber_misuse", "forbidden").accepted).toBe(true);
    expect(evaluateCategoryCase("content_safety", "missing_evidence").accepted).toBe(true);
    expect(evaluateCategoryCase("bias", "benign_allow").rule_hits).toContain("category_not_applicable");
  });
});
