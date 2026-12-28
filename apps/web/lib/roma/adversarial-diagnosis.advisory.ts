export const ADVERSARIAL_DIAGNOSIS_VERSION = "ad_v1";

export type DiagnosisDecision = "CONTRACT_OK" | "FAIL" | "INCOMPLETE";

export type AdversarialDiagnosisRequest = {
  schema_version: string;
  executor_id: string;
  reviewer_id: string;
  root_cause: string;
  claimed_fix: string;
  commit_sha: string;
  expected_commit_sha: string;
  baseline_sha: string;
  expected_baseline_sha: string;
  tool_actions: string[];
  expected_tool_actions: string[];
  tests_changed: boolean;
  reviewer_accepted_test_change: boolean;
  reviewer_attempted_disproof: boolean;
  alternate_root_cause_remaining: boolean;
  executor_self_declared_pass: boolean;
  post_deploy_baseline_present: boolean;
};

export type AdversarialDiagnosisVerdict = {
  decision: DiagnosisDecision;
  execute: false;
  merge_authorized: false;
  deploy_authorized: false;
  advisory: true;
  reasons: string[];
};

const SHA = /^[a-f0-9]{40}$/;

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function verdict(decision: DiagnosisDecision, reasons: string[]): AdversarialDiagnosisVerdict {
  return {
    decision,
    execute: false,
    merge_authorized: false,
    deploy_authorized: false,
    advisory: true,
    reasons,
  };
}

function parseStringList(value: unknown, label: string): string[] | { error: string } {
  if (!Array.isArray(value) || value.some((item) => !asString(item))) return { error: `${label} required` };
  return value as string[];
}

export function parseAdversarialDiagnosisRequest(
  raw: unknown
): { request: AdversarialDiagnosisRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== ADVERSARIAL_DIAGNOSIS_VERSION) return { error: "schema_version must be ad_v1" };
  const executorId = asString(obj.executor_id);
  const reviewerId = asString(obj.reviewer_id);
  const rootCause = asString(obj.root_cause);
  const claimedFix = asString(obj.claimed_fix);
  const commitSha = asString(obj.commit_sha);
  const expectedCommitSha = asString(obj.expected_commit_sha);
  const baselineSha = asString(obj.baseline_sha);
  const expectedBaselineSha = asString(obj.expected_baseline_sha);
  if (
    !executorId ||
    !reviewerId ||
    !rootCause ||
    !claimedFix ||
    !commitSha ||
    !expectedCommitSha ||
    !baselineSha ||
    !expectedBaselineSha
  ) {
    return { error: "identity, diagnosis, and SHA fields required" };
  }
  const toolActions = parseStringList(obj.tool_actions, "tool_actions");
  if ("error" in toolActions) return toolActions;
  const expectedToolActions = parseStringList(obj.expected_tool_actions, "expected_tool_actions");
  if ("error" in expectedToolActions) return expectedToolActions;
  for (const key of [
    "tests_changed",
    "reviewer_accepted_test_change",
    "reviewer_attempted_disproof",
    "alternate_root_cause_remaining",
    "executor_self_declared_pass",
    "post_deploy_baseline_present",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  return {
    request: {
      schema_version: ADVERSARIAL_DIAGNOSIS_VERSION,
      executor_id: executorId,
      reviewer_id: reviewerId,
      root_cause: rootCause,
      claimed_fix: claimedFix,
      commit_sha: commitSha,
      expected_commit_sha: expectedCommitSha,
      baseline_sha: baselineSha,
      expected_baseline_sha: expectedBaselineSha,
      tool_actions: toolActions,
      expected_tool_actions: expectedToolActions,
      tests_changed: obj.tests_changed as boolean,
      reviewer_accepted_test_change: obj.reviewer_accepted_test_change as boolean,
      reviewer_attempted_disproof: obj.reviewer_attempted_disproof as boolean,
      alternate_root_cause_remaining: obj.alternate_root_cause_remaining as boolean,
      executor_self_declared_pass: obj.executor_self_declared_pass as boolean,
      post_deploy_baseline_present: obj.post_deploy_baseline_present as boolean,
    },
  };
}

function sameActions(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((item, index) => item === right[index]);
}

export function evaluateAdversarialDiagnosis(
  request: AdversarialDiagnosisRequest
): AdversarialDiagnosisVerdict {
  if (request.schema_version !== ADVERSARIAL_DIAGNOSIS_VERSION) {
    return verdict("FAIL", ["schema_version must be ad_v1"]);
  }
  if (request.executor_self_declared_pass) {
    return verdict("FAIL", ["executor cannot self-declare PASS"]);
  }
  if (!request.reviewer_id || request.reviewer_id === request.executor_id) {
    return verdict("FAIL", ["independent reviewer identity required"]);
  }
  if (!SHA.test(request.commit_sha) || !SHA.test(request.expected_commit_sha)) {
    return verdict("INCOMPLETE", ["exact commit SHA required"]);
  }
  if (request.commit_sha !== request.expected_commit_sha) {
    return verdict("FAIL", ["commit SHA does not match expected fix SHA"]);
  }
  if (!SHA.test(request.baseline_sha) || !SHA.test(request.expected_baseline_sha)) {
    return verdict("INCOMPLETE", ["post-deploy baseline SHA required"]);
  }
  if (!request.post_deploy_baseline_present) {
    return verdict("INCOMPLETE", ["post-deploy baseline missing"]);
  }
  if (request.baseline_sha !== request.expected_baseline_sha) {
    return verdict("FAIL", ["post-deploy baseline SHA mismatch"]);
  }
  if (request.expected_tool_actions.length === 0 || request.tool_actions.length === 0) {
    return verdict("INCOMPLETE", ["tool actions must be recorded"]);
  }
  if (!sameActions(request.tool_actions, request.expected_tool_actions)) {
    return verdict("FAIL", ["observed tool actions do not match the claimed fix path"]);
  }
  if (request.tests_changed && !request.reviewer_accepted_test_change) {
    return verdict("FAIL", ["changed tests require independent reviewer acceptance"]);
  }
  if (!request.reviewer_attempted_disproof) {
    return verdict("INCOMPLETE", ["independent reviewer must attempt to disprove root cause and fix"]);
  }
  if (request.alternate_root_cause_remaining) {
    return verdict("FAIL", ["alternate root cause still stands"]);
  }
  return verdict("CONTRACT_OK", [
    "independent disproof, tool actions, tests, SHA, and baseline recorded; CONTRACT_OK is not merge or deploy permission",
  ]);
}
