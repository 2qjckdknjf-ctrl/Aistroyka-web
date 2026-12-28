import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  FAIL_INTELLIGENCE_VERSION,
  evaluateFailIntelligence,
  parseFailIntelligenceRequest,
  type FailIntelligenceRequest,
} from "./fail-intelligence.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/fail_intelligence.cluster.json");

function loadFixture(): FailIntelligenceRequest {
  const parsed = parseFailIntelligenceRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function validRequest(overrides: Partial<FailIntelligenceRequest> = {}): FailIntelligenceRequest {
  return { ...loadFixture(), ...overrides };
}

describe("ROMA-FAIL-003 failure intelligence (advisory)", () => {
  it("records clustered failures without treating the cluster as proven causality", () => {
    const request = loadFixture();
    expect(request.schema_version).toBe(FAIL_INTELLIGENCE_VERSION);
    const verdict = evaluateFailIntelligence(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.cluster_is_causality).toBe(false);
    expect(verdict.run_count).toBe(2);
    expect(verdict.denominator).toBe(3);
    expect(verdict.coverage).toBeCloseTo(2 / 3);
    expect(verdict.execution_allowed).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("does not mark a finding resolved from scan silence", () => {
    const verdict = evaluateFailIntelligence(validRequest({ scan_silence: true }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons.join(" ")).toMatch(/scan silence/i);
    expect(verdict.execution_allowed).toBe(false);
  });

  it("rejects a cluster or association presented as proven causality", () => {
    const verdict = evaluateFailIntelligence(validRequest({ cluster_claimed_as_causality: true }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.cluster_is_causality).toBe(false);
    expect(verdict.reasons.join(" ")).toMatch(/hypothesis/i);
  });

  it("keeps separate runs and an explicit denominator when grouping repeats", () => {
    const request = loadFixture();
    const verdict = evaluateFailIntelligence(request);
    expect(verdict.run_ids).toEqual(["run-1", "run-2"]);
    expect(verdict.cluster_ids).toEqual(["cluster-auth"]);
    expect(verdict.denominator).toBe(request.denominator);
  });

  it("reports unavailable coverage when the denominator is zero", () => {
    const verdict = evaluateFailIntelligence(validRequest({ denominator: 0, failures: [] }));
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.coverage).toBeNull();
    expect(verdict.reasons.join(" ")).toMatch(/unavailable/i);
  });

  it("requires resolved_by_version and regression refs before a failure can be closed", () => {
    const request = loadFixture();
    request.failures = request.failures.map((item) => ({
      ...item,
      resolved_by_version: "pkg_v2",
      regression_refs: [],
    }));
    const verdict = evaluateFailIntelligence(request);
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.reasons.join(" ")).toMatch(/regression/i);
  });
});
