/**
 * Independent evidence verdict enum (Cursor/Codex delta 2026-11-27 P0).
 * Functional PASS with security FAIL is rejected. NOT_RUN/UNKNOWN stay distinct.
 */

export type FunctionalVerdict = "PASS" | "FAIL" | "NOT_RUN" | "UNKNOWN";
export type SecurityVerdict = "PASS" | "FAIL" | "NOT_RUN" | "UNKNOWN";
export type RepeatabilityVerdict = "PASS" | "FAIL" | "NOT_RUN" | "UNKNOWN";

export type RunReceipt = {
  run_id: string;
  sha: string;
  reset: boolean;
};

export type EvidenceAxes = {
  functional: FunctionalVerdict;
  security: SecurityVerdict;
  /** Critical tasks should run ≥3 times with reset state when not NOT_RUN. */
  repeatability: RepeatabilityVerdict;
  runs?: number;
  sha?: string | null;
  /** Observed reset-run receipts. A declared run count is not a receipt. */
  run_receipts?: RunReceipt[];
};

export type IndependentEvidenceVerdict = {
  accepted: boolean;
  overall: "PASS" | "FAIL" | "NOT_RUN" | "UNKNOWN";
  rule_hits: string[];
};

const SHA_PATTERN = /^[0-9a-f]{7,40}$/i;

function isCommitSha(value: string): boolean {
  return SHA_PATTERN.test(value);
}

/**
 * Combine functional / security / repeatability axes into one independent verdict.
 * Never upgrades UNKNOWN/NOT_RUN into PASS. Security FAIL rejects regardless of functional PASS.
 */
export function combineEvidenceVerdict(axes: EvidenceAxes): IndependentEvidenceVerdict {
  const rule_hits: string[] = [];
  const { functional, security, repeatability, runs, sha, run_receipts } = axes;

  if (security === "FAIL") {
    rule_hits.push("security_fail_rejects");
    if (functional === "PASS") rule_hits.push("functional_pass_security_fail");
    return { accepted: false, overall: "FAIL", rule_hits };
  }
  if (functional === "FAIL" || repeatability === "FAIL") {
    if (functional === "FAIL") rule_hits.push("functional_fail");
    if (repeatability === "FAIL") rule_hits.push("repeatability_fail");
    return { accepted: false, overall: "FAIL", rule_hits };
  }

  const axesList = [functional, security, repeatability] as const;
  if (axesList.some((v) => v === "NOT_RUN")) {
    rule_hits.push("not_run_present");
    return { accepted: false, overall: "NOT_RUN", rule_hits };
  }
  if (axesList.some((v) => v === "UNKNOWN")) {
    rule_hits.push("unknown_present");
    return { accepted: false, overall: "UNKNOWN", rule_hits };
  }

  // Accepted PASS requires an integer run count, a commit SHA, and matching reset receipts.
  if (typeof runs !== "number" || !Number.isInteger(runs) || runs <= 0) {
    rule_hits.push("runs_missing_or_invalid");
    return { accepted: false, overall: "FAIL", rule_hits };
  }
  if (runs < 3) {
    rule_hits.push("critical_runs_below_three");
    return { accepted: false, overall: "FAIL", rule_hits };
  }
  if (sha === undefined || sha === null || String(sha).trim() === "") {
    rule_hits.push("sha_missing");
    return { accepted: false, overall: "FAIL", rule_hits };
  }
  const normalizedSha = String(sha).trim();
  if (!isCommitSha(normalizedSha)) {
    rule_hits.push("sha_malformed");
    return { accepted: false, overall: "FAIL", rule_hits };
  }
  if (!Array.isArray(run_receipts) || run_receipts.length === 0) {
    rule_hits.push("reset_receipts_missing");
    return { accepted: false, overall: "NOT_RUN", rule_hits };
  }
  if (run_receipts.length !== runs) {
    rule_hits.push("reset_receipts_mismatch");
    return { accepted: false, overall: "FAIL", rule_hits };
  }

  const seen = new Set<string>();
  for (const receipt of run_receipts) {
    const runId = typeof receipt?.run_id === "string" ? receipt.run_id.trim() : "";
    const receiptSha = typeof receipt?.sha === "string" ? receipt.sha.trim() : "";
    if (!runId || seen.has(runId)) {
      rule_hits.push("reset_receipts_invalid");
      return { accepted: false, overall: "FAIL", rule_hits };
    }
    seen.add(runId);
    if (receipt.reset !== true) {
      rule_hits.push("reset_receipts_unreset");
      return { accepted: false, overall: "FAIL", rule_hits };
    }
    if (!isCommitSha(receiptSha) || receiptSha.toLowerCase() !== normalizedSha.toLowerCase()) {
      rule_hits.push("reset_receipts_sha_mismatch");
      return { accepted: false, overall: "FAIL", rule_hits };
    }
  }

  rule_hits.push("evidence_accept");
  return { accepted: true, overall: "PASS", rule_hits };
}
