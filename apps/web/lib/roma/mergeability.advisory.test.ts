import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MERGEABILITY_VERSION,
  evaluateMergeability,
  parseMergeabilityRequest,
  type MergeabilityRequest,
} from "./mergeability.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/mergeability.ready.json");

function loadFixture(): MergeabilityRequest {
  const parsed = parseMergeabilityRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<MergeabilityRequest> = {}): MergeabilityRequest {
  return { ...loadFixture(), ...overrides };
}

describe("Mergeability contract (advisory)", () => {
  it("records advisory eligibility only and never authorizes merge", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(MERGEABILITY_VERSION);
    const verdict = evaluateMergeability(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.merge_eligible).toBe(true);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.owner_merge_rules_unchanged).toBe(true);
    expect(verdict.advisory).toBe(true);
  });

  it("blocks HEAD or base SHA mismatch", () => {
    expect(
      evaluateMergeability(request({ pr_head_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" })).reasons
    ).toContain("exact HEAD SHA mismatch");
    expect(
      evaluateMergeability(request({ base_sha: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" })).decision
    ).toBe("BLOCKED");
  });

  it("blocks required CI that is not SUCCESS, including UNKNOWN", () => {
    expect(
      evaluateMergeability(
        request({ required_ci: [{ name: "check", status: "FAILURE" }] })
      ).reasons
    ).toContain("required CI check is FAILURE");
    expect(
      evaluateMergeability(
        request({ required_ci: [{ name: "check", status: "UNKNOWN" }] })
      ).merge_eligible
    ).toBe(false);
    expect(
      evaluateMergeability(
        request({ required_ci: [{ name: "check", status: "PENDING" }] })
      ).merge_authorized
    ).toBe(false);
  });

  it("blocks missing non-author approval, unresolved threads, and conflicts", () => {
    expect(
      evaluateMergeability(
        request({
          required_reviews: [{ reviewer: "pr-author", author: "pr-author", state: "APPROVED" }],
        })
      ).reasons
    ).toContain("self-approval does not satisfy required review");
    expect(
      evaluateMergeability(
        request({
          required_reviews: [{ reviewer: "independent-reviewer", author: "pr-author", state: "PENDING" }],
        })
      ).decision
    ).toBe("BLOCKED");
    expect(evaluateMergeability(request({ unresolved_threads: 1 })).decision).toBe("BLOCKED");
    expect(evaluateMergeability(request({ conflicts: true })).decision).toBe("BLOCKED");
  });

  it("blocks stale package, policy, or evidence", () => {
    expect(evaluateMergeability(request({ package_digest: "pkg-old" })).reasons).toContain("stale package digest");
    expect(evaluateMergeability(request({ policy_digest: "policy-old" })).decision).toBe("BLOCKED");
    expect(evaluateMergeability(request({ evidence_fresh: false, evidence_status: "STALE" })).merge_eligible).toBe(
      false
    );
    expect(evaluateMergeability(request({ evidence_status: "FAIL" })).decision).toBe("BLOCKED");
  });

  it("requires exploitable-path security findings and independent verifier agreement", () => {
    expect(
      evaluateMergeability(
        request({
          security_findings: [{ id: "CVE-TEST", exploitable_path: false, severity: "high" }],
        })
      ).reasons
    ).toContain("security finding CVE-TEST lacks exploitable path proof");
    expect(
      evaluateMergeability(
        request({
          security_findings: [{ id: "PATH-1", exploitable_path: true, severity: "high" }],
        })
      ).decision
    ).toBe("BLOCKED");
    expect(
      evaluateMergeability(
        request({
          verifier_verdicts: [
            { identity: "verifier-a", digest: "sha256:verifier-a", verdict: "PASS" },
            { identity: "verifier-b", digest: "sha256:verifier-b", verdict: "FAIL" },
          ],
        })
      ).reasons
    ).toContain("independent verifier disagreement blocks eligibility");
    expect(
      evaluateMergeability(
        request({
          verifier_verdicts: [{ identity: "verifier-a", digest: "short", verdict: "PASS" }],
        })
      ).reasons
    ).toContain("missing or incomplete independent verifier proof");
  });
});
