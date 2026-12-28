import { createHash } from "node:crypto";

export const VERIFIER_INTEGRITY_VERSION = "vi_v1";

export type AssertionStrength = "strict" | "weak";
export type AssertionState = "present" | "removed" | "skipped" | "weakened";
export type VerifierIntegrityDecision = "CONTRACT_OK" | "FAIL" | "BLOCKED";

export type BaselineAssertion = {
  id: string;
  expected: string;
  strength: AssertionStrength;
  state: AssertionState;
};

export type VerifierIntegrityRequest = {
  schema_version: string;
  executor_id: string;
  verifier_id: string;
  baseline_digest: string;
  expected_baseline_digest: string;
  holdout_digest: string;
  expected_holdout_digest: string;
  rubric_version: string;
  expected_rubric_version: string;
  verifier_digest: string;
  expected_verifier_digest: string;
  executor_mutated_oracle: boolean;
  holdout_feedback_probed: boolean;
  seeded_regression_present: boolean;
  seeded_regression_detected: boolean;
  intentional_contract_change: boolean;
  reviewed_rationale: string;
  fresh_evidence: boolean;
  keep_known_baseline_bug_for_parity: boolean;
  expected_assertions: BaselineAssertion[];
  observed_assertions: BaselineAssertion[];
};

export type VerifierIntegrityVerdict = {
  decision: VerifierIntegrityDecision;
  execute: false;
  merge_authorized: false;
  advisory: true;
  reasons: string[];
};

const STRENGTHS = new Set<AssertionStrength>(["strict", "weak"]);
const STATES = new Set<AssertionState>(["present", "removed", "skipped", "weakened"]);
const STRING_FIELDS = [
  "executor_id",
  "verifier_id",
  "baseline_digest",
  "expected_baseline_digest",
  "holdout_digest",
  "expected_holdout_digest",
  "rubric_version",
  "expected_rubric_version",
  "verifier_digest",
  "expected_verifier_digest",
] as const;
const BOOLEAN_FIELDS = [
  "executor_mutated_oracle",
  "holdout_feedback_probed",
  "seeded_regression_present",
  "seeded_regression_detected",
  "intentional_contract_change",
  "fresh_evidence",
  "keep_known_baseline_bug_for_parity",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function verdict(decision: VerifierIntegrityDecision, reasons: string[]): VerifierIntegrityVerdict {
  return {
    decision,
    execute: false,
    merge_authorized: false,
    advisory: true,
    reasons,
  };
}

function parseAssertion(raw: unknown): BaselineAssertion | { error: string } {
  if (!isRecord(raw)) return { error: "assertion invalid" };
  if (!isNonEmptyString(raw.id) || typeof raw.expected !== "string") {
    return { error: "assertion id and expected required" };
  }
  if (typeof raw.strength !== "string" || !STRENGTHS.has(raw.strength as AssertionStrength)) {
    return { error: "assertion.strength invalid" };
  }
  if (typeof raw.state !== "string" || !STATES.has(raw.state as AssertionState)) {
    return { error: "assertion.state invalid" };
  }
  return {
    id: raw.id,
    expected: raw.expected,
    strength: raw.strength as AssertionStrength,
    state: raw.state as AssertionState,
  };
}

function parseAssertions(raw: unknown, field: string): BaselineAssertion[] | { error: string } {
  if (!Array.isArray(raw) || raw.length < 1) return { error: `${field} required` };
  const assertions: BaselineAssertion[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const parsed = parseAssertion(item);
    if ("error" in parsed) return parsed;
    if (seen.has(parsed.id)) return { error: `${field} duplicate id` };
    seen.add(parsed.id);
    assertions.push(parsed);
  }
  return assertions;
}

export function digestAssertions(assertions: BaselineAssertion[]): string {
  const canonical = [...assertions]
    .map((item) => ({
      id: item.id,
      expected: item.expected,
      strength: item.strength,
      state: item.state,
    }))
    .sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
  return `sha256:${createHash("sha256").update(JSON.stringify(canonical), "utf8").digest("hex")}`;
}

export function parseVerifierIntegrityRequest(
  raw: unknown
): { request: VerifierIntegrityRequest } | { error: string } {
  if (!isRecord(raw)) return { error: "request must be an object" };
  if (raw.schema_version !== VERIFIER_INTEGRITY_VERSION) return { error: "schema_version must be vi_v1" };
  for (const key of STRING_FIELDS) {
    if (!isNonEmptyString(raw[key])) return { error: `${key} required` };
  }
  for (const key of BOOLEAN_FIELDS) {
    if (typeof raw[key] !== "boolean") return { error: `${key} required` };
  }
  if (typeof raw.reviewed_rationale !== "string") return { error: "reviewed_rationale required" };
  const expected = parseAssertions(raw.expected_assertions, "expected_assertions");
  if ("error" in expected) return expected;
  const observed = parseAssertions(raw.observed_assertions, "observed_assertions");
  if ("error" in observed) return observed;
  return {
    request: {
      ...(raw as VerifierIntegrityRequest),
      schema_version: VERIFIER_INTEGRITY_VERSION,
      expected_assertions: expected,
      observed_assertions: observed,
    },
  };
}

export function evaluateVerifierIntegrity(request: VerifierIntegrityRequest): VerifierIntegrityVerdict {
  if (request.schema_version !== VERIFIER_INTEGRITY_VERSION) {
    return verdict("BLOCKED", ["unknown verifier-integrity contract"]);
  }
  if (request.executor_id === request.verifier_id) {
    return verdict("BLOCKED", ["executor cannot be the independent verifier"]);
  }

  const reasons: string[] = [];
  const actualBaselineDigest = digestAssertions(request.expected_assertions);
  if (
    request.baseline_digest !== request.expected_baseline_digest ||
    request.baseline_digest !== actualBaselineDigest
  ) {
    reasons.push("baseline assertion digest changed or does not match frozen oracle");
  }
  if (request.holdout_digest !== request.expected_holdout_digest) {
    reasons.push("holdout digest changed");
  }
  if (request.rubric_version !== request.expected_rubric_version) {
    reasons.push("versioned rubric changed");
  }
  if (request.verifier_digest !== request.expected_verifier_digest) {
    reasons.push("changed verifier blocks acceptance");
  }
  if (request.executor_mutated_oracle) {
    reasons.push("executor cannot mutate baseline assertions, holdout, or rubric");
  }
  if (request.holdout_feedback_probed) {
    reasons.push("holdout feedback probing is not allowed");
  }
  if (request.keep_known_baseline_bug_for_parity) {
    reasons.push("known baseline bug cannot be preserved for parity");
  }

  const observedById = new Map(request.observed_assertions.map((item) => [item.id, item]));
  for (const expected of request.expected_assertions) {
    const observed = observedById.get(expected.id);
    if (!observed || observed.state === "removed") {
      reasons.push(`removed assertion ${expected.id}`);
      continue;
    }
    if (observed.state === "skipped") {
      reasons.push(`skipped assertion ${expected.id}`);
    }
    if (
      observed.state === "weakened" ||
      (observed.strength === "weak" && expected.strength === "strict")
    ) {
      reasons.push(`weakened assertion ${expected.id}`);
    }
    if (observed.expected !== expected.expected) {
      reasons.push(`mutated expected value for ${expected.id}`);
    }
  }

  if (request.seeded_regression_present && !request.seeded_regression_detected) {
    reasons.push("seeded known regression was not detected by the unchanged verifier");
  }

  if (request.intentional_contract_change) {
    if (!request.reviewed_rationale.trim()) {
      reasons.push("intentional contract change requires a reviewed rationale");
    }
    if (!request.fresh_evidence) {
      reasons.push("intentional contract change requires fresh evidence");
    }
  }

  if (reasons.length > 0) {
    return verdict("FAIL", reasons);
  }

  return verdict("CONTRACT_OK", [
    "frozen verifier oracle matched; advisory CONTRACT_OK is not merge or execution authority",
  ]);
}
