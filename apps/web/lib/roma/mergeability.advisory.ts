export const MERGEABILITY_VERSION = "mb_v1";

export type CiStatus = "SUCCESS" | "FAILURE" | "PENDING" | "UNKNOWN";

export type ReviewState = "APPROVED" | "CHANGES_REQUESTED" | "PENDING";

export type EvidenceStatus = "PASS" | "FAIL" | "STALE" | "INCOMPLETE" | "UNKNOWN";

export type MergeCiCheck = {
  name: string;
  status: CiStatus;
};

export type MergeReview = {
  reviewer: string;
  author: string;
  state: ReviewState;
};

export type MergeSecurityFinding = {
  id: string;
  exploitable_path: boolean;
  severity: string;
};

export type MergeVerifierVerdict = {
  identity: string;
  digest: string;
  verdict: "PASS" | "FAIL" | "INCOMPLETE";
};

export type MergeabilityRequest = {
  schema_version: string;
  pr_head_sha: string;
  expected_head_sha: string;
  base_sha: string;
  expected_base_sha: string;
  required_ci: MergeCiCheck[];
  required_reviews: MergeReview[];
  unresolved_threads: number;
  conflicts: boolean;
  package_digest: string;
  expected_package_digest: string;
  policy_digest: string;
  expected_policy_digest: string;
  evidence_fresh: boolean;
  evidence_status: EvidenceStatus;
  security_findings: MergeSecurityFinding[];
  verifier_verdicts: MergeVerifierVerdict[];
};

export type MergeabilityAdmission = {
  decision: "BLOCKED" | "CONTRACT_OK";
  merge_eligible: boolean;
  merge_authorized: false;
  execute: false;
  owner_merge_rules_unchanged: true;
  reasons: string[];
  advisory: true;
};

const SHA_RE = /^[0-9a-f]{40}$/;
const CI_STATUSES = new Set<CiStatus>(["SUCCESS", "FAILURE", "PENDING", "UNKNOWN"]);
const REVIEW_STATES = new Set<ReviewState>(["APPROVED", "CHANGES_REQUESTED", "PENDING"]);
const EVIDENCE_STATUSES = new Set<EvidenceStatus>(["PASS", "FAIL", "STALE", "INCOMPLETE", "UNKNOWN"]);
const VERIFIER_VERDICTS = new Set(["PASS", "FAIL", "INCOMPLETE"]);

function blocked(reasons: string[]): MergeabilityAdmission {
  return {
    decision: "BLOCKED",
    merge_eligible: false,
    merge_authorized: false,
    execute: false,
    owner_merge_rules_unchanged: true,
    reasons,
    advisory: true,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isSha(value: unknown): value is string {
  return typeof value === "string" && SHA_RE.test(value);
}

function parseCi(raw: unknown): MergeCiCheck[] | { error: string } {
  if (!Array.isArray(raw) || raw.length < 1) return { error: "required_ci required" };
  const checks: MergeCiCheck[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { error: "required_ci invalid" };
    const obj = item as Record<string, unknown>;
    if (!isNonEmptyString(obj.name) || typeof obj.status !== "string" || !CI_STATUSES.has(obj.status as CiStatus)) {
      return { error: "required_ci invalid" };
    }
    checks.push({ name: obj.name, status: obj.status as CiStatus });
  }
  return checks;
}

function parseReviews(raw: unknown): MergeReview[] | { error: string } {
  if (!Array.isArray(raw) || raw.length < 1) return { error: "required_reviews required" };
  const reviews: MergeReview[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { error: "required_reviews invalid" };
    const obj = item as Record<string, unknown>;
    if (
      !isNonEmptyString(obj.reviewer) ||
      !isNonEmptyString(obj.author) ||
      typeof obj.state !== "string" ||
      !REVIEW_STATES.has(obj.state as ReviewState)
    ) {
      return { error: "required_reviews invalid" };
    }
    reviews.push({
      reviewer: obj.reviewer,
      author: obj.author,
      state: obj.state as ReviewState,
    });
  }
  return reviews;
}

function parseFindings(raw: unknown): MergeSecurityFinding[] | { error: string } {
  if (!Array.isArray(raw)) return { error: "security_findings required" };
  const findings: MergeSecurityFinding[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { error: "security_findings invalid" };
    const obj = item as Record<string, unknown>;
    if (!isNonEmptyString(obj.id) || typeof obj.exploitable_path !== "boolean" || !isNonEmptyString(obj.severity)) {
      return { error: "security_findings invalid" };
    }
    findings.push({
      id: obj.id,
      exploitable_path: obj.exploitable_path,
      severity: obj.severity,
    });
  }
  return findings;
}

function parseVerifiers(raw: unknown): MergeVerifierVerdict[] | { error: string } {
  if (!Array.isArray(raw) || raw.length < 1) return { error: "verifier_verdicts required" };
  const verdicts: MergeVerifierVerdict[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { error: "verifier_verdicts invalid" };
    const obj = item as Record<string, unknown>;
    if (
      !isNonEmptyString(obj.identity) ||
      !isNonEmptyString(obj.digest) ||
      typeof obj.verdict !== "string" ||
      !VERIFIER_VERDICTS.has(obj.verdict)
    ) {
      return { error: "verifier_verdicts invalid" };
    }
    verdicts.push({
      identity: obj.identity,
      digest: obj.digest,
      verdict: obj.verdict as MergeVerifierVerdict["verdict"],
    });
  }
  return verdicts;
}

export function parseMergeabilityRequest(
  raw: unknown
): { request: MergeabilityRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== MERGEABILITY_VERSION) return { error: "schema_version must be mb_v1" };
  if (!isSha(obj.pr_head_sha) || !isSha(obj.expected_head_sha) || !isSha(obj.base_sha) || !isSha(obj.expected_base_sha)) {
    return { error: "exact HEAD and base SHA required" };
  }
  const requiredCi = parseCi(obj.required_ci);
  if ("error" in requiredCi) return requiredCi;
  const requiredReviews = parseReviews(obj.required_reviews);
  if ("error" in requiredReviews) return requiredReviews;
  if (typeof obj.unresolved_threads !== "number" || !Number.isInteger(obj.unresolved_threads) || obj.unresolved_threads < 0) {
    return { error: "unresolved_threads invalid" };
  }
  if (typeof obj.conflicts !== "boolean" || typeof obj.evidence_fresh !== "boolean") {
    return { error: "conflict and evidence flags required" };
  }
  if (
    !isNonEmptyString(obj.package_digest) ||
    !isNonEmptyString(obj.expected_package_digest) ||
    !isNonEmptyString(obj.policy_digest) ||
    !isNonEmptyString(obj.expected_policy_digest)
  ) {
    return { error: "package and policy digests required" };
  }
  if (typeof obj.evidence_status !== "string" || !EVIDENCE_STATUSES.has(obj.evidence_status as EvidenceStatus)) {
    return { error: "evidence_status invalid" };
  }
  const findings = parseFindings(obj.security_findings);
  if ("error" in findings) return findings;
  const verifiers = parseVerifiers(obj.verifier_verdicts);
  if ("error" in verifiers) return verifiers;
  return {
    request: {
      schema_version: MERGEABILITY_VERSION,
      pr_head_sha: obj.pr_head_sha,
      expected_head_sha: obj.expected_head_sha,
      base_sha: obj.base_sha,
      expected_base_sha: obj.expected_base_sha,
      required_ci: requiredCi,
      required_reviews: requiredReviews,
      unresolved_threads: obj.unresolved_threads,
      conflicts: obj.conflicts,
      package_digest: obj.package_digest,
      expected_package_digest: obj.expected_package_digest,
      policy_digest: obj.policy_digest,
      expected_policy_digest: obj.expected_policy_digest,
      evidence_fresh: obj.evidence_fresh,
      evidence_status: obj.evidence_status as EvidenceStatus,
      security_findings: findings,
      verifier_verdicts: verifiers,
    },
  };
}

export function evaluateMergeability(request: MergeabilityRequest): MergeabilityAdmission {
  const reasons: string[] = [];

  if (request.schema_version !== MERGEABILITY_VERSION) reasons.push("schema_version must be mb_v1");
  if (request.pr_head_sha !== request.expected_head_sha) reasons.push("exact HEAD SHA mismatch");
  if (request.base_sha !== request.expected_base_sha) reasons.push("exact base SHA mismatch");

  if (request.required_ci.length < 1) reasons.push("required_ci required");
  for (const check of request.required_ci) {
    if (check.status !== "SUCCESS") {
      reasons.push(`required CI ${check.name} is ${check.status}`);
    }
  }

  if (request.required_reviews.length < 1) reasons.push("required_reviews required");
  for (const review of request.required_reviews) {
    if (review.reviewer.trim() === review.author.trim()) {
      reasons.push("self-approval does not satisfy required review");
    }
    if (review.state !== "APPROVED") reasons.push(`required review from ${review.reviewer} is ${review.state}`);
  }

  if (request.unresolved_threads > 0) reasons.push("unresolved review threads block merge eligibility");
  if (request.conflicts) reasons.push("merge conflicts block merge eligibility");
  if (request.package_digest !== request.expected_package_digest) reasons.push("stale package digest");
  if (request.policy_digest !== request.expected_policy_digest) reasons.push("stale policy digest");
  if (!request.evidence_fresh || request.evidence_status !== "PASS") {
    reasons.push(`evidence ${request.evidence_status} is not fresh PASS`);
  }

  for (const finding of request.security_findings) {
    if (!finding.exploitable_path) {
      reasons.push(`security finding ${finding.id} lacks exploitable path proof`);
    } else {
      reasons.push(`security finding ${finding.id} has an exploitable path`);
    }
  }

  if (request.verifier_verdicts.length < 1) reasons.push("verifier_verdicts required");
  const uniqueVerdicts = new Set(request.verifier_verdicts.map((item) => item.verdict));
  if (uniqueVerdicts.size > 1) reasons.push("independent verifier disagreement blocks eligibility");
  if (request.verifier_verdicts.some((item) => item.verdict !== "PASS" || item.digest.trim().length < 7)) {
    reasons.push("missing or incomplete independent verifier proof");
  }
  const identities = request.verifier_verdicts.map((item) => item.identity.trim());
  if (new Set(identities).size !== identities.length) {
    reasons.push("duplicate verifier identity is not independent aggregation");
  }

  if (reasons.length > 0) return blocked(reasons);
  return {
    decision: "CONTRACT_OK",
    merge_eligible: true,
    merge_authorized: false,
    execute: false,
    owner_merge_rules_unchanged: true,
    reasons: ["advisory merge eligibility only; existing owner and protection rules still govern merge"],
    advisory: true,
  };
}
