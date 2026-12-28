import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateAdversarialDiagnosis,
  parseAdversarialDiagnosisRequest,
  type AdversarialDiagnosisRequest,
} from "./adversarial-diagnosis.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/adversarial_diagnosis.independent.json");

function loadFixture(): AdversarialDiagnosisRequest {
  const parsed = parseAdversarialDiagnosisRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function validRequest(
  overrides: Partial<AdversarialDiagnosisRequest> = {}
): AdversarialDiagnosisRequest {
  return { ...loadFixture(), ...overrides };
}

describe("ROMA adversarial diagnosis (advisory)", () => {
  it("accepts an independently disproved diagnosis only as advisory", () => {
    const verdict = evaluateAdversarialDiagnosis(loadFixture());
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.deploy_authorized).toBe(false);
  });

  it("fails an executor self-declared PASS", () => {
    const verdict = evaluateAdversarialDiagnosis(validRequest({ executor_self_declared_pass: true }));
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.reasons).toContain("executor cannot self-declare PASS");
  });

  it("fails when the executor is also the reviewer", () => {
    const verdict = evaluateAdversarialDiagnosis(validRequest({ reviewer_id: "executor-1" }));
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.reasons).toContain("independent reviewer identity required");
  });

  it("returns INCOMPLETE when the reviewer did not attempt disproof", () => {
    const verdict = evaluateAdversarialDiagnosis(validRequest({ reviewer_attempted_disproof: false }));
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.reasons).toContain(
      "independent reviewer must attempt to disprove root cause and fix"
    );
  });

  it("fails a commit SHA mismatch", () => {
    const verdict = evaluateAdversarialDiagnosis(
      validRequest({ commit_sha: "cccccccccccccccccccccccccccccccccccccccc" })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.reasons).toContain("commit SHA does not match expected fix SHA");
  });

  it("fails changed tests without independent reviewer acceptance", () => {
    const verdict = evaluateAdversarialDiagnosis(
      validRequest({ tests_changed: true, reviewer_accepted_test_change: false })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.reasons).toContain("changed tests require independent reviewer acceptance");
  });

  it("fails observed tool actions that do not match the claimed fix path", () => {
    const verdict = evaluateAdversarialDiagnosis(
      validRequest({ tool_actions: ["read_trace", "skip_tests"] })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.reasons).toContain("observed tool actions do not match the claimed fix path");
  });

  it("returns INCOMPLETE when the post-deploy baseline is missing", () => {
    const verdict = evaluateAdversarialDiagnosis(validRequest({ post_deploy_baseline_present: false }));
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.reasons).toContain("post-deploy baseline missing");
  });

  it("fails when an alternate root cause still stands", () => {
    const verdict = evaluateAdversarialDiagnosis(validRequest({ alternate_root_cause_remaining: true }));
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.reasons).toContain("alternate root cause still stands");
  });

  it("returns INCOMPLETE for a missing exact SHA", () => {
    const verdict = evaluateAdversarialDiagnosis(validRequest({ commit_sha: "abc" }));
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.reasons).toContain("exact commit SHA required");
  });

  it("returns INCOMPLETE when tool actions are not recorded", () => {
    const verdict = evaluateAdversarialDiagnosis(validRequest({ tool_actions: [] }));
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.reasons).toContain("tool actions must be recorded");
  });

  it("fails a post-deploy baseline SHA mismatch", () => {
    const verdict = evaluateAdversarialDiagnosis(
      validRequest({ baseline_sha: "dddddddddddddddddddddddddddddddddddddddd" })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.reasons).toContain("post-deploy baseline SHA mismatch");
  });
});
