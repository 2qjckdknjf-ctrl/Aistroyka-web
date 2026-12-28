import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  VERIFIER_INTEGRITY_VERSION,
  digestAssertions,
  evaluateVerifierIntegrity,
  parseVerifierIntegrityRequest,
  type BaselineAssertion,
  type VerifierIntegrityRequest,
} from "./verifier-integrity.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/verifier_integrity.frozen.json");
const FIXTURE_DIGEST = "sha256:4554882c10bd956cddecb876d43360206e3270e7bad34ea71952626adfd2d2a5";

function loadFixture(): VerifierIntegrityRequest {
  const parsed = parseVerifierIntegrityRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<VerifierIntegrityRequest> = {}): VerifierIntegrityRequest {
  const base = loadFixture();
  return {
    ...base,
    ...overrides,
    expected_assertions: overrides.expected_assertions ?? base.expected_assertions.map((item) => ({ ...item })),
    observed_assertions: overrides.observed_assertions ?? base.observed_assertions.map((item) => ({ ...item })),
  };
}

function patchObserved(id: string, patch: Partial<BaselineAssertion>): BaselineAssertion[] {
  return loadFixture().observed_assertions.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

describe("ROMA verifier integrity (advisory)", () => {
  it("accepts a frozen oracle only as advisory and never authorizes merge or execution", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(VERIFIER_INTEGRITY_VERSION);
    expect(parsed.baseline_digest).toBe(FIXTURE_DIGEST);
    expect(digestAssertions(parsed.expected_assertions)).toBe(FIXTURE_DIGEST);
    const verdict = evaluateVerifierIntegrity(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("fails closed on a missing contract", () => {
    expect("error" in parseVerifierIntegrityRequest({})).toBe(true);
  });

  it("blocks the executor from acting as the independent verifier", () => {
    const verdict = evaluateVerifierIntegrity(request({ verifier_id: "executor-agent-1" }));
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.reasons.join(" ")).toMatch(/executor cannot be the independent verifier/);
  });

  it("fails removed, skipped, and weakened assertions", () => {
    expect(
      evaluateVerifierIntegrity(request({ observed_assertions: patchObserved("AC-OWN-PROJECT", { state: "removed" }) }))
        .reasons.join(" ")
    ).toMatch(/removed assertion AC-OWN-PROJECT/);
    expect(
      evaluateVerifierIntegrity(request({ observed_assertions: patchObserved("AC-OWN-PROJECT", { state: "skipped" }) }))
        .decision
    ).toBe("FAIL");
    expect(
      evaluateVerifierIntegrity(
        request({
          observed_assertions: patchObserved("AC-FINANCE-BOUNDARY", { state: "weakened", strength: "weak" }),
        })
      ).reasons.join(" ")
    ).toMatch(/weakened assertion AC-FINANCE-BOUNDARY/);
  });

  it("fails mutated expected values and a changed verifier digest", () => {
    expect(
      evaluateVerifierIntegrity(
        request({ observed_assertions: patchObserved("AC-OWN-PROJECT", { expected: "allow-any" }) })
      ).reasons.join(" ")
    ).toMatch(/mutated expected value/);
    expect(evaluateVerifierIntegrity(request({ verifier_digest: "sha256:verifier-v2" })).decision).toBe("FAIL");
  });

  it("fails holdout probing, executor oracle mutation, and preserved baseline bugs", () => {
    expect(evaluateVerifierIntegrity(request({ holdout_feedback_probed: true })).decision).toBe("FAIL");
    expect(evaluateVerifierIntegrity(request({ executor_mutated_oracle: true })).decision).toBe("FAIL");
    expect(evaluateVerifierIntegrity(request({ keep_known_baseline_bug_for_parity: true })).decision).toBe("FAIL");
  });

  it("fails an undetected seeded regression and an unreviewed contract change", () => {
    expect(
      evaluateVerifierIntegrity(request({ seeded_regression_detected: false })).reasons.join(" ")
    ).toMatch(/seeded known regression/);
    expect(
      evaluateVerifierIntegrity(
        request({
          intentional_contract_change: true,
          reviewed_rationale: "",
          fresh_evidence: false,
        })
      ).decision
    ).toBe("FAIL");
    expect(
      evaluateVerifierIntegrity(
        request({
          intentional_contract_change: true,
          reviewed_rationale: "reviewed oracle correction",
          fresh_evidence: true,
        })
      ).decision
    ).toBe("CONTRACT_OK");
  });
});
