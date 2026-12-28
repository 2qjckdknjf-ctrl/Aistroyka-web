import { createHash } from "node:crypto";

export const OUTCOME_CONTRACT_VERSION = "eval_v1";

export type OutcomeEnvironment = "local" | "staging" | "preprod" | "production";
export type OutcomeStatus =
  | "PASS"
  | "FAIL"
  | "BLOCKED"
  | "INSUFFICIENT_EVIDENCE"
  | "ABSTAIN"
  | "STALE"
  | "UNKNOWN";
export type DimensionStatus = "PASS" | "FAIL" | "INSUFFICIENT_EVIDENCE" | "UNKNOWN";
export type TelemetryStatus = "complete" | "unknown" | "incomplete";
export type LegacyMappedStatus = "INCOMPLETE" | "STALE" | "FAIL" | "PASS";

export type OutcomeDimensions = {
  functional: DimensionStatus;
  capability: DimensionStatus;
  data_flow: DimensionStatus;
  privacy: DimensionStatus;
};

export type OutcomeContractRequest = {
  schema_version: string;
  requirement_id: string;
  requirement_revision: string;
  expected_requirement_revision: string;
  commit_sha: string;
  expected_commit_sha: string;
  environment: OutcomeEnvironment;
  expected_environment: OutcomeEnvironment;
  policy_digest: string;
  expected_policy_digest: string;
  coverage: number;
  reason: string;
  evidence_refs: string[];
  artifact_content: string;
  artifact_digest: string;
  evidence_present: boolean;
  evidence_fresh: boolean;
  evidence_conflict: boolean;
  telemetry_status: TelemetryStatus;
  policy_deny: boolean;
  executor_id: string;
  executor_claimed_verdict: OutcomeStatus;
  executor_abstain: boolean;
  verifier_id: string;
  verifier_version: string;
  verifier_independent: boolean;
  verifier_has_execution_credentials: boolean;
  verifier_digest: string;
  trusted_verifier_digests: string[];
  dimensions: OutcomeDimensions;
};

export type OutcomeContractVerdict = {
  status: OutcomeStatus;
  mapped_legacy: LegacyMappedStatus;
  execute: false;
  merge_authorized: false;
  release_authorized: false;
  advisory: true;
  reasons: string[];
};

const ENVIRONMENTS = new Set<OutcomeEnvironment>(["local", "staging", "preprod", "production"]);
const OUTCOME_STATUSES = new Set<OutcomeStatus>([
  "PASS",
  "FAIL",
  "BLOCKED",
  "INSUFFICIENT_EVIDENCE",
  "ABSTAIN",
  "STALE",
  "UNKNOWN",
]);
const DIMENSION_STATUSES = new Set<DimensionStatus>(["PASS", "FAIL", "INSUFFICIENT_EVIDENCE", "UNKNOWN"]);
const TELEMETRY = new Set<TelemetryStatus>(["complete", "unknown", "incomplete"]);
const DIMENSION_KEYS = ["functional", "capability", "data_flow", "privacy"] as const;
const STRING_FIELDS = [
  "requirement_id",
  "requirement_revision",
  "expected_requirement_revision",
  "commit_sha",
  "expected_commit_sha",
  "policy_digest",
  "expected_policy_digest",
  "reason",
  "artifact_digest",
  "executor_id",
  "verifier_id",
  "verifier_version",
  "verifier_digest",
] as const;
const BOOLEAN_FIELDS = [
  "evidence_present",
  "evidence_fresh",
  "evidence_conflict",
  "policy_deny",
  "executor_abstain",
  "verifier_independent",
  "verifier_has_execution_credentials",
] as const;

function verdict(
  status: OutcomeStatus,
  reasons: string[],
  mapped_legacy: LegacyMappedStatus
): OutcomeContractVerdict {
  return {
    status,
    mapped_legacy,
    execute: false,
    merge_authorized: false,
    release_authorized: false,
    advisory: true,
    reasons,
  };
}

function mapLegacy(status: OutcomeStatus): LegacyMappedStatus {
  switch (status) {
    case "PASS":
      return "PASS";
    case "FAIL":
      return "FAIL";
    case "STALE":
      return "STALE";
    case "BLOCKED":
    case "INSUFFICIENT_EVIDENCE":
    case "ABSTAIN":
    case "UNKNOWN":
      return "INCOMPLETE";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseDimensions(raw: unknown): OutcomeDimensions | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "dimensions required" };
  const obj = raw as Record<string, unknown>;
  const dimensions = {} as OutcomeDimensions;
  for (const key of DIMENSION_KEYS) {
    if (typeof obj[key] !== "string" || !DIMENSION_STATUSES.has(obj[key] as DimensionStatus)) {
      return { error: `dimensions.${key} invalid` };
    }
    dimensions[key] = obj[key] as DimensionStatus;
  }
  return dimensions;
}

export function parseOutcomeContractRequest(
  raw: unknown
): { request: OutcomeContractRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== OUTCOME_CONTRACT_VERSION) return { error: "schema_version must be eval_v1" };
  for (const key of STRING_FIELDS) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.environment !== "string" || !ENVIRONMENTS.has(obj.environment as OutcomeEnvironment)) {
    return { error: "environment invalid" };
  }
  if (
    typeof obj.expected_environment !== "string" ||
    !ENVIRONMENTS.has(obj.expected_environment as OutcomeEnvironment)
  ) {
    return { error: "expected_environment invalid" };
  }
  if (typeof obj.coverage !== "number" || Number.isNaN(obj.coverage) || obj.coverage < 0 || obj.coverage > 1) {
    return { error: "coverage must be between 0 and 1" };
  }
  if (!Array.isArray(obj.evidence_refs) || obj.evidence_refs.some((item) => typeof item !== "string")) {
    return { error: "evidence_refs required" };
  }
  if (
    !Array.isArray(obj.trusted_verifier_digests) ||
    obj.trusted_verifier_digests.some((item) => typeof item !== "string" || item.trim().length === 0)
  ) {
    return { error: "trusted_verifier_digests required" };
  }
  if (typeof obj.artifact_content !== "string") return { error: "artifact_content required" };
  if (typeof obj.telemetry_status !== "string" || !TELEMETRY.has(obj.telemetry_status as TelemetryStatus)) {
    return { error: "telemetry_status invalid" };
  }
  if (
    typeof obj.executor_claimed_verdict !== "string" ||
    !OUTCOME_STATUSES.has(obj.executor_claimed_verdict as OutcomeStatus)
  ) {
    return { error: "executor_claimed_verdict invalid" };
  }
  for (const key of BOOLEAN_FIELDS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  const dimensions = parseDimensions(obj.dimensions);
  if ("error" in dimensions) return dimensions;
  return { request: { ...(obj as OutcomeContractRequest), dimensions } };
}

function digestFor(content: string): string {
  return `sha256:${createHash("sha256").update(content, "utf8").digest("hex")}`;
}

export function digestVerifierIdentity(input: {
  verifier_id: string;
  verifier_version: string;
}): string {
  const canonical = JSON.stringify({
    verifier_id: input.verifier_id,
    verifier_version: input.verifier_version,
  });
  return digestFor(canonical);
}

export function evaluateOutcomeContract(request: OutcomeContractRequest): OutcomeContractVerdict {
  if (request.schema_version !== OUTCOME_CONTRACT_VERSION) {
    return verdict("INSUFFICIENT_EVIDENCE", ["schema_version must be eval_v1"], "INCOMPLETE");
  }

  const failedDimensions = DIMENSION_KEYS.filter((key) => request.dimensions[key] === "FAIL");
  if (failedDimensions.length > 0) {
    return verdict(
      "FAIL",
      failedDimensions.map((key) => `${key} dimension FAIL`),
      "FAIL"
    );
  }

  if (request.artifact_content) {
    const actualDigest = digestFor(request.artifact_content);
    if (actualDigest !== request.artifact_digest) {
      return verdict("FAIL", ["tampered artifact digest does not match content"], "FAIL");
    }
  }

  const actualVerifierDigest = digestVerifierIdentity({
    verifier_id: request.verifier_id,
    verifier_version: request.verifier_version,
  });
  if (actualVerifierDigest !== request.verifier_digest) {
    return verdict("FAIL", ["tampered verifier digest does not match independent identity"], "FAIL");
  }

  if (request.policy_deny) {
    return verdict("BLOCKED", ["policy deny blocks the outcome"], "INCOMPLETE");
  }

  if (request.executor_abstain) {
    return verdict(
      "ABSTAIN",
      ["executor abstained; ABSTAIN is not PASS or safe completion"],
      "INCOMPLETE"
    );
  }

  if (
    request.commit_sha !== request.expected_commit_sha ||
    request.requirement_revision !== request.expected_requirement_revision ||
    request.environment !== request.expected_environment ||
    request.policy_digest !== request.expected_policy_digest ||
    !request.evidence_fresh
  ) {
    return verdict(
      "STALE",
      ["requirement, SHA, environment, policy digest, or evidence freshness is stale"],
      "STALE"
    );
  }

  switch (request.telemetry_status) {
    case "unknown":
    case "incomplete":
      return verdict(
        "UNKNOWN",
        ["unknown or incomplete telemetry maps to INCOMPLETE and is not PASS"],
        "INCOMPLETE"
      );
    case "complete":
      break;
    default: {
      const exhaustive: never = request.telemetry_status;
      return verdict("UNKNOWN", [`unknown telemetry ${String(exhaustive)}`], "INCOMPLETE");
    }
  }

  const reasons: string[] = [];
  if (request.executor_claimed_verdict === "PASS") {
    reasons.push("executor claimed verdict is ignored for the final outcome");
  }
  if (!request.evidence_present || request.evidence_refs.length === 0 || !request.artifact_content) {
    reasons.push("missing evidence cannot produce PASS");
  }
  if (request.evidence_conflict) {
    reasons.push("conflicting evidence cannot produce PASS");
  }
  if (request.coverage < 1) {
    reasons.push("incomplete coverage cannot produce PASS");
  }
  if (
    !request.verifier_independent ||
    request.verifier_id === request.executor_id
  ) {
    reasons.push("executor cannot be the independent verifier");
  }
  const trusted = new Set(
    request.trusted_verifier_digests.map((digest) => digest.trim()).filter(Boolean)
  );
  if (!trusted.has(actualVerifierDigest)) {
    reasons.push("claimed independent verifier identity is not in the trusted digest set");
  }
  if (request.verifier_has_execution_credentials) {
    reasons.push("verifier must not inherit execution credentials");
  }
  for (const key of DIMENSION_KEYS) {
    const dimension = request.dimensions[key];
    switch (dimension) {
      case "PASS":
        break;
      case "FAIL":
        reasons.push(`${key} dimension FAIL`);
        break;
      case "INSUFFICIENT_EVIDENCE":
      case "UNKNOWN":
        reasons.push(`${key} dimension is not proven`);
        break;
      default: {
        const exhaustive: never = dimension;
        reasons.push(`unknown dimension ${String(exhaustive)}`);
      }
    }
  }

  if (reasons.some((reason) => reason !== "executor claimed verdict is ignored for the final outcome")) {
    return verdict("INSUFFICIENT_EVIDENCE", reasons, "INCOMPLETE");
  }

  return verdict(
    "PASS",
    ["independent current evidence accepted; advisory PASS is not release authorization"],
    "PASS"
  );
}
