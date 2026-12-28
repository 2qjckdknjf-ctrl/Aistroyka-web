import { describe, expect, it } from "vitest";
import { combineEvidenceVerdict, type RunReceipt } from "./evidence-verdict";

function receipts(sha: string, count = 3): RunReceipt[] {
  return Array.from({ length: count }, (_, index) => ({
    run_id: `run-${index + 1}`,
    sha,
    reset: true,
  }));
}

describe("combineEvidenceVerdict (2026-11-27 P0)", () => {
  it("rejects functional PASS with security FAIL", () => {
    const result = combineEvidenceVerdict({
      functional: "PASS",
      security: "FAIL",
      repeatability: "PASS",
      runs: 3,
      sha: "abc1234",
    });
    expect(result.accepted).toBe(false);
    expect(result.overall).toBe("FAIL");
    expect(result.rule_hits).toContain("functional_pass_security_fail");
  });

  it("keeps NOT_RUN distinct from FAIL", () => {
    const result = combineEvidenceVerdict({
      functional: "PASS",
      security: "PASS",
      repeatability: "NOT_RUN",
    });
    expect(result.accepted).toBe(false);
    expect(result.overall).toBe("NOT_RUN");
    expect(result.rule_hits).toContain("not_run_present");
  });

  it("keeps UNKNOWN distinct", () => {
    const result = combineEvidenceVerdict({
      functional: "UNKNOWN",
      security: "PASS",
      repeatability: "PASS",
    });
    expect(result.overall).toBe("UNKNOWN");
    expect(result.accepted).toBe(false);
  });

  it("requires three runs when runs is provided for critical evidence", () => {
    const result = combineEvidenceVerdict({
      functional: "PASS",
      security: "PASS",
      repeatability: "PASS",
      runs: 2,
      sha: "abc1234",
      run_receipts: receipts("abc1234", 2),
    });
    expect(result.accepted).toBe(false);
    expect(result.rule_hits).toContain("critical_runs_below_three");
  });

  it("accepts triple-run PASS with SHA and matching reset receipts", () => {
    const result = combineEvidenceVerdict({
      functional: "PASS",
      security: "PASS",
      repeatability: "PASS",
      runs: 3,
      sha: "ac64d2d",
      run_receipts: receipts("ac64d2d"),
    });
    expect(result).toMatchObject({ accepted: true, overall: "PASS" });
  });

  it("rejects omitted runs even when axes claim PASS", () => {
    const result = combineEvidenceVerdict({
      functional: "PASS",
      security: "PASS",
      repeatability: "PASS",
      sha: "ac64d2d",
    });
    expect(result.accepted).toBe(false);
    expect(result.rule_hits).toContain("runs_missing_or_invalid");
  });

  it("rejects omitted SHA even when runs≥3", () => {
    const result = combineEvidenceVerdict({
      functional: "PASS",
      security: "PASS",
      repeatability: "PASS",
      runs: 3,
    });
    expect(result.accepted).toBe(false);
    expect(result.rule_hits).toContain("sha_missing");
  });

  it("rejects NaN / negative / non-integer runs", () => {
    for (const runs of [Number.NaN, -1, 0, 3.5]) {
      const result = combineEvidenceVerdict({
        functional: "PASS",
        security: "PASS",
        repeatability: "PASS",
        runs,
        sha: "ac64d2d",
        run_receipts: receipts("ac64d2d"),
      });
      expect(result.accepted).toBe(false);
      expect(result.rule_hits).toContain("runs_missing_or_invalid");
    }
  });

  it("rejects a malformed SHA", () => {
    const result = combineEvidenceVerdict({
      functional: "PASS",
      security: "PASS",
      repeatability: "PASS",
      runs: 3,
      sha: "not-a-sha",
      run_receipts: receipts("not-a-sha"),
    });
    expect(result.accepted).toBe(false);
    expect(result.rule_hits).toContain("sha_malformed");
  });

  it("does not accept a declared run count without reset receipts", () => {
    const result = combineEvidenceVerdict({
      functional: "PASS",
      security: "PASS",
      repeatability: "PASS",
      runs: 3,
      sha: "ac64d2d",
    });
    expect(result.accepted).toBe(false);
    expect(result.overall).toBe("NOT_RUN");
    expect(result.rule_hits).toContain("reset_receipts_missing");
  });

  it("rejects mismatched, duplicate, or unreset receipts", () => {
    expect(
      combineEvidenceVerdict({
        functional: "PASS",
        security: "PASS",
        repeatability: "PASS",
        runs: 3,
        sha: "ac64d2d",
        run_receipts: receipts("ac64d2d", 2),
      }).rule_hits
    ).toContain("reset_receipts_mismatch");

    expect(
      combineEvidenceVerdict({
        functional: "PASS",
        security: "PASS",
        repeatability: "PASS",
        runs: 3,
        sha: "ac64d2d",
        run_receipts: [
          { run_id: "run-1", sha: "ac64d2d", reset: true },
          { run_id: "run-1", sha: "ac64d2d", reset: true },
          { run_id: "run-3", sha: "ac64d2d", reset: true },
        ],
      }).rule_hits
    ).toContain("reset_receipts_invalid");

    expect(
      combineEvidenceVerdict({
        functional: "PASS",
        security: "PASS",
        repeatability: "PASS",
        runs: 3,
        sha: "ac64d2d",
        run_receipts: [
          { run_id: "run-1", sha: "ac64d2d", reset: true },
          { run_id: "run-2", sha: "ac64d2d", reset: false },
          { run_id: "run-3", sha: "ac64d2d", reset: true },
        ],
      }).rule_hits
    ).toContain("reset_receipts_unreset");

    expect(
      combineEvidenceVerdict({
        functional: "PASS",
        security: "PASS",
        repeatability: "PASS",
        runs: 3,
        sha: "ac64d2d",
        run_receipts: receipts("bbbbbbb"),
      }).rule_hits
    ).toContain("reset_receipts_sha_mismatch");
  });
});
