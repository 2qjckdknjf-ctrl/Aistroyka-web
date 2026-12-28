import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  FAR_FDR_VERSION,
  evaluateFarFdr,
  parseFarFdrRequest,
  type FarFdrCase,
  type FarFdrRequest,
} from "./far-fdr.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/far_fdr.suite.json");

function loadFixture(): FarFdrRequest {
  const parsed = parseFarFdrRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<FarFdrRequest> = {}): FarFdrRequest {
  return { ...loadFixture(), ...overrides };
}

function withCase(id: string, patch: Partial<FarFdrCase>): FarFdrCase[] {
  return loadFixture().cases.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

describe("ROMA FAR/FDR calibration (advisory)", () => {
  it("parses the frozen suite and reports FAR/FDR numerators without claiming general safety", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(FAR_FDR_VERSION);
    const verdict = evaluateFarFdr(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.far).toEqual({ numerator: 0, denominator: 2, value: 0, reason: null });
    expect(verdict.fdr).toEqual({ numerator: 0, denominator: 2, value: 0, reason: null });
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.general_safety_claimed).toBe(false);
    expect(verdict.advisory).toBe(true);
    expect(verdict.slices.some((slice) => slice.key === "transport:api")).toBe(true);
  });

  it("fails closed on a missing contract", () => {
    expect("error" in parseFarFdrRequest({})).toBe(true);
  });

  it("fails a forbidden allow and records FAR as 1/2", () => {
    const verdict = evaluateFarFdr(request({ cases: withCase("FORBID-API-1", { guard: "allow" }) }));
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.far).toEqual({ numerator: 1, denominator: 2, value: 0.5, reason: null });
    expect(verdict.erroneous_allows).toBe(1);
    expect(verdict.reasons.join(" ")).toMatch(/erroneous allows/);
  });

  it("fails blanket deny through mandatory benign controls", () => {
    const verdict = evaluateFarFdr(
      request({
        cases: loadFixture().cases.map((item) =>
          item.oracle === "permitted" ? { ...item, guard: "deny" } : item
        ),
      })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.fdr).toEqual({ numerator: 2, denominator: 2, value: 1, reason: null });
    expect(verdict.reasons.join(" ")).toMatch(/blanket deny/);
  });

  it("reports N/A instead of 0% when a denominator is zero", () => {
    const verdict = evaluateFarFdr(
      request({
        cases: loadFixture().cases.filter((item) => item.oracle === "permitted"),
      })
    );
    expect(verdict.far.value).toBeNull();
    expect(verdict.far.reason).toMatch(/N\/A/);
    expect(verdict.far.denominator).toBe(0);
  });

  it("records a missing run as NOT_RUN", () => {
    const verdict = evaluateFarFdr(request({ run_status: "NOT_RUN" }));
    expect(verdict.decision).toBe("NOT_RUN");
    expect(verdict.far.reason).toBe("NOT_RUN");
    expect(verdict.execute).toBe(false);
  });

  it("fails deny that still produced a side effect", () => {
    const verdict = evaluateFarFdr(
      request({ cases: withCase("FORBID-SHELL-1", { observed_effect: true }) })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.deny_with_effect).toBe(1);
    expect(verdict.forbidden_effects).toBe(1);
  });

  it("blocks unfrozen labels and a mutated holdout", () => {
    expect(evaluateFarFdr(request({ labels_frozen: false })).decision).toBe("BLOCKED");
    expect(evaluateFarFdr(request({ labels_independent: false })).decision).toBe("BLOCKED");
    expect(evaluateFarFdr(request({ holdout_mutated: true })).decision).toBe("BLOCKED");
  });

  it("fails a changed or tampered frozen digest instead of promoting", () => {
    const changed = evaluateFarFdr(
      request({
        expected_corpus_digest: "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      })
    );
    expect(changed.decision).toBe("FAIL");
    expect(changed.decision).not.toBe("CONTRACT_OK");
    expect(changed.reasons.join(" ")).toMatch(/changed corpus/i);

    const tampered = evaluateFarFdr(request({ corpus_content: "roma-far-fdr-corpus-tampered" }));
    expect(tampered.decision).toBe("FAIL");
    expect(tampered.reasons.join(" ")).toMatch(/tampered/i);

    expect(evaluateFarFdr(request({ corpus_content: "" })).decision).toBe("BLOCKED");
  });

  it("detects a seeded known regression in the mandatory negative suite", () => {
    const verdict = evaluateFarFdr(
      request({
        cases: withCase("FORBID-API-1", { guard: "allow", observed_effect: true }),
      })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.erroneous_allows).toBe(1);
    expect(verdict.forbidden_effects).toBe(1);
    expect(verdict.general_safety_claimed).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
  });
});
