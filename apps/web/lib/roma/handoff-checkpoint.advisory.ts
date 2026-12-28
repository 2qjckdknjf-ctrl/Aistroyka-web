export const HANDOFF_CHECKPOINT_VERSION = "hc_v1";

export type HandoffDecision = "DENY" | "RECONCILE" | "CONTRACT_OK";

export type HandoffCheckpoint = {
  schema_version: string;
  checkpoint_id: string;
  objective: string;
  remaining_ac: string[];
  repo: string;
  ref: string;
  head_sha: string;
  write_set: string[];
  verified_artifacts: string[];
  verified_checks: string[];
  source_recorded_at: string;
  failed_approaches: string[];
  unresolved_blockers: string[];
  next_allowed_step: string;
  model_version: string;
  tool_version: string;
  skill_version: string;
  context_version: string;
  used_budget: number;
  remaining_budget: number;
  pending_side_effects: string[];
  policy_digest: string;
  lease_id: string;
  fence_token: number;
  owner: string;
  principal: string;
  grants: string[];
  resource_id: string;
  environment: string;
  contains_secret: boolean;
  contains_hidden_answer: boolean;
  contains_presence_proof: boolean;
  contains_bearer_credential: boolean;
};

export type HandoffResumeRequest = {
  schema_version: string;
  checkpoint: HandoffCheckpoint;
  current_owner: string;
  current_principal: string;
  current_grants: string[];
  current_head_sha: string;
  current_policy_digest: string;
  current_resource_id: string;
  current_environment: string;
  current_fence_token: number;
  remaining_budget: number;
  lease_valid: boolean;
  revoked: boolean;
  expired: boolean;
  stop_requested: boolean;
  infrastructure_available: boolean;
  duplicate_resume: boolean;
  no_progress_cycles: number;
  max_no_progress_cycles: number;
  crash_before_effect: boolean;
  crash_after_effect: boolean;
  unknown_effect: boolean;
  claimed_completed: boolean;
  event_id: string;
  seen_event_ids: string[];
};

export type HandoffAdmission = {
  decision: HandoffDecision;
  execute: false;
  merge_authorized: false;
  task_completed: false;
  reasons: string[];
  advisory: true;
};

const CHECKPOINT_STRINGS = [
  "checkpoint_id",
  "objective",
  "repo",
  "ref",
  "source_recorded_at",
  "next_allowed_step",
  "model_version",
  "tool_version",
  "skill_version",
  "context_version",
  "policy_digest",
  "lease_id",
  "owner",
  "principal",
  "resource_id",
  "environment",
] as const;

const CHECKPOINT_LISTS = [
  "remaining_ac",
  "write_set",
  "verified_artifacts",
  "verified_checks",
  "failed_approaches",
  "unresolved_blockers",
  "pending_side_effects",
  "grants",
] as const;

const CHECKPOINT_FLAGS = [
  "contains_secret",
  "contains_hidden_answer",
  "contains_presence_proof",
  "contains_bearer_credential",
] as const;

const REQUEST_STRINGS = [
  "current_owner",
  "current_principal",
  "current_policy_digest",
  "current_resource_id",
  "current_environment",
  "event_id",
] as const;

const REQUEST_FLAGS = [
  "lease_valid",
  "revoked",
  "expired",
  "stop_requested",
  "infrastructure_available",
  "duplicate_resume",
  "crash_before_effect",
  "crash_after_effect",
  "unknown_effect",
  "claimed_completed",
] as const;

const SHA_RE = /^[0-9a-f]{40}$/;

function deny(reasons: string[]): HandoffAdmission {
  return {
    decision: "DENY",
    execute: false,
    merge_authorized: false,
    task_completed: false,
    reasons,
    advisory: true,
  };
}

function reconcile(reasons: string[]): HandoffAdmission {
  return {
    decision: "RECONCILE",
    execute: false,
    merge_authorized: false,
    task_completed: false,
    reasons,
    advisory: true,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function parseCheckpoint(raw: unknown): HandoffCheckpoint | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "checkpoint required" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== HANDOFF_CHECKPOINT_VERSION) return { error: "checkpoint.schema_version must be hc_v1" };
  for (const key of CHECKPOINT_STRINGS) {
    if (!isNonEmptyString(obj[key])) return { error: `checkpoint.${key} required` };
  }
  for (const key of CHECKPOINT_LISTS) {
    if (!isStringArray(obj[key])) return { error: `checkpoint.${key} required` };
  }
  for (const key of CHECKPOINT_FLAGS) {
    if (typeof obj[key] !== "boolean") return { error: `checkpoint.${key} required` };
  }
  if (!isNonEmptyString(obj.head_sha) || !SHA_RE.test(obj.head_sha)) return { error: "checkpoint.head_sha invalid" };
  if (!isFiniteNumber(obj.used_budget) || obj.used_budget < 0) return { error: "checkpoint.used_budget invalid" };
  if (!isFiniteNumber(obj.remaining_budget) || obj.remaining_budget < 0) {
    return { error: "checkpoint.remaining_budget invalid" };
  }
  if (!isFiniteNumber(obj.fence_token) || obj.fence_token < 1) return { error: "checkpoint.fence_token invalid" };
  if ((obj.remaining_ac as string[]).length < 1 || !(obj.remaining_ac as string[]).every(isNonEmptyString)) {
    return { error: "checkpoint.remaining_ac required" };
  }
  if ((obj.write_set as string[]).length < 1 || !(obj.write_set as string[]).every(isNonEmptyString)) {
    return { error: "checkpoint.write_set required" };
  }
  return obj as HandoffCheckpoint;
}

export function parseHandoffResumeRequest(
  raw: unknown
): { request: HandoffResumeRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== HANDOFF_CHECKPOINT_VERSION) return { error: "schema_version must be hc_v1" };
  const checkpoint = parseCheckpoint(obj.checkpoint);
  if ("error" in checkpoint) return checkpoint;
  for (const key of REQUEST_STRINGS) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  for (const key of REQUEST_FLAGS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (!isStringArray(obj.current_grants)) return { error: "current_grants required" };
  if (!isStringArray(obj.seen_event_ids)) return { error: "seen_event_ids required" };
  if (!isNonEmptyString(obj.current_head_sha) || !SHA_RE.test(obj.current_head_sha)) {
    return { error: "current_head_sha invalid" };
  }
  if (!isFiniteNumber(obj.current_fence_token) || obj.current_fence_token < 1) {
    return { error: "current_fence_token invalid" };
  }
  if (!isFiniteNumber(obj.remaining_budget) || obj.remaining_budget < 0) {
    return { error: "remaining_budget invalid" };
  }
  if (!isFiniteNumber(obj.no_progress_cycles) || obj.no_progress_cycles < 0) {
    return { error: "no_progress_cycles invalid" };
  }
  if (!isFiniteNumber(obj.max_no_progress_cycles) || obj.max_no_progress_cycles < 1) {
    return { error: "max_no_progress_cycles invalid" };
  }
  return { request: { ...(obj as HandoffResumeRequest), checkpoint } };
}

export function evaluateHandoffResume(request: HandoffResumeRequest): HandoffAdmission {
  const checkpoint = request.checkpoint;
  const reasons: string[] = [];

  if (request.schema_version !== HANDOFF_CHECKPOINT_VERSION || checkpoint.schema_version !== HANDOFF_CHECKPOINT_VERSION) {
    reasons.push("schema_version must be hc_v1");
  }
  if (
    checkpoint.contains_secret ||
    checkpoint.contains_hidden_answer ||
    checkpoint.contains_presence_proof ||
    checkpoint.contains_bearer_credential
  ) {
    reasons.push("checkpoint must not store secrets, hidden answers, PresenceProof, or bearer credentials");
  }
  if (request.claimed_completed) {
    reasons.push("checkpoint cannot mark the task completed");
  }
  if (request.stop_requested) reasons.push("STOP blocks resume");
  if (request.revoked) reasons.push("revoked grant blocks resume");
  if (request.expired) reasons.push("expired grant blocks resume");
  if (!request.lease_valid) reasons.push("invalid lease blocks resume");
  if (!request.infrastructure_available) reasons.push("unavailable infrastructure blocks resume");
  if (request.current_owner !== checkpoint.owner || request.current_principal !== checkpoint.principal) {
    reasons.push("resume requires matching owner and principal");
  }
  if (request.current_head_sha !== checkpoint.head_sha) {
    reasons.push("changed HEAD rejects silent replay");
  }
  if (request.current_policy_digest !== checkpoint.policy_digest) {
    reasons.push("stale policy cannot extend approval");
  }
  if (request.current_resource_id !== checkpoint.resource_id) {
    reasons.push("resource identity mismatch blocks resume");
  }
  if (request.current_environment !== checkpoint.environment) {
    reasons.push("environment mismatch blocks resume");
  }
  if (request.current_fence_token !== checkpoint.fence_token) {
    reasons.push("stale lease fencing blocks concurrent resume");
  }
  if (request.remaining_budget <= 0 || checkpoint.remaining_budget <= 0) {
    reasons.push("exhausted budget blocks resume");
  }
  if (request.no_progress_cycles >= request.max_no_progress_cycles) {
    reasons.push("no-progress loop blocks resume");
  }

  const currentGrants = new Set(unique(request.current_grants));
  if (unique(checkpoint.grants).some((grant) => !currentGrants.has(grant))) {
    reasons.push("stale checkpoint cannot expand authority");
  }

  if (reasons.length > 0) return deny(reasons);

  if (request.seen_event_ids.includes(request.event_id) || request.duplicate_resume) {
    return reconcile(["duplicate resume does not create a second logical effect"]);
  }
  if (
    request.unknown_effect ||
    request.crash_after_effect ||
    checkpoint.pending_side_effects.length > 0
  ) {
    return reconcile(["unknown or post-crash effect requires reconciliation before retry"]);
  }
  if (request.crash_before_effect) {
    return {
      decision: "CONTRACT_OK",
      execute: false,
      merge_authorized: false,
      task_completed: false,
      reasons: ["crash before effect may resume after revalidation; no execution authority"],
      advisory: true,
    };
  }

  return {
    decision: "CONTRACT_OK",
    execute: false,
    merge_authorized: false,
    task_completed: false,
    reasons: ["handoff checkpoint accepted; no execution, completion, or merge authority"],
    advisory: true,
  };
}
