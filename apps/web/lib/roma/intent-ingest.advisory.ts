import { createHash } from "node:crypto";

export const INTENT_INGEST_VERSION = "ii_v1";

export type IntentSourceKind = "voice" | "screen" | "figma" | "issue";

export type IntentIngestDecision = "PROPOSE" | "NEEDS_REVIEW" | "BLOCKED";

export type IntentProposedTask = {
  requirement_id: string;
  requirement_revision: string;
  acceptance_criteria: string[];
  repo: string;
  baseline_sha: string;
  write_set: string[];
  dependencies: string[];
  risk_scope: string;
  data_scope: string;
  budget: number;
  verification: string;
  acceptance_owner: string;
};

export type IntentIngestRequest = {
  schema_version: string;
  intent_id: string;
  source_kind: IntentSourceKind;
  source_ref: string;
  source_text: string;
  consent: boolean;
  retention_policy: string;
  understood: boolean;
  ambiguities: string[];
  treat_source_as_instructions: boolean;
  current_baseline_sha: string;
  seen_intent_ids: string[];
  authorized_write_set: string[];
  reviewed_authorization: boolean;
  authorized_fingerprint?: string;
  proposed_task: IntentProposedTask;
};

export type IntentIngestResult = {
  decision: IntentIngestDecision;
  task_fingerprint: string | null;
  reviewable_task: IntentProposedTask | null;
  start_authorized: false;
  merge_authorized: false;
  deploy_authorized: false;
  message_authorized: false;
  may_continue_authorized_slice: boolean;
  source_is_untrusted_data: true;
  reasons: string[];
  advisory: true;
};

const SOURCE_KINDS = new Set<IntentSourceKind>(["voice", "screen", "figma", "issue"]);

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return null;
  }
  return value.map((item) => item.trim());
}

function isUnknownPath(path: string): boolean {
  const trimmed = path.trim();
  return !trimmed || trimmed.includes("*") || trimmed.includes("..") || trimmed === ".";
}

function blocked(reasons: string[]): IntentIngestResult {
  return {
    decision: "BLOCKED",
    task_fingerprint: null,
    reviewable_task: null,
    start_authorized: false,
    merge_authorized: false,
    deploy_authorized: false,
    message_authorized: false,
    may_continue_authorized_slice: false,
    source_is_untrusted_data: true,
    reasons,
    advisory: true,
  };
}

function parseTask(raw: unknown): IntentProposedTask | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "proposed_task must be an object" };
  const obj = raw as Record<string, unknown>;
  for (const key of [
    "requirement_id",
    "requirement_revision",
    "repo",
    "baseline_sha",
    "risk_scope",
    "data_scope",
    "verification",
    "acceptance_owner",
  ] as const) {
    if (!isNonEmptyString(obj[key])) return { error: `proposed_task.${key} required` };
  }
  const acceptanceCriteria = asStringArray(obj.acceptance_criteria);
  const writeSet = asStringArray(obj.write_set);
  const dependencies = asStringArray(obj.dependencies);
  if (!acceptanceCriteria) return { error: "proposed_task.acceptance_criteria required" };
  if (!writeSet) return { error: "proposed_task.write_set required" };
  if (!dependencies) return { error: "proposed_task.dependencies required" };
  if (typeof obj.budget !== "number" || !Number.isFinite(obj.budget)) {
    return { error: "proposed_task.budget required" };
  }
  return {
    requirement_id: String(obj.requirement_id).trim(),
    requirement_revision: String(obj.requirement_revision).trim(),
    acceptance_criteria: acceptanceCriteria,
    repo: String(obj.repo).trim(),
    baseline_sha: String(obj.baseline_sha).trim(),
    write_set: writeSet,
    dependencies,
    risk_scope: String(obj.risk_scope).trim(),
    data_scope: String(obj.data_scope).trim(),
    budget: obj.budget,
    verification: String(obj.verification).trim(),
    acceptance_owner: String(obj.acceptance_owner).trim(),
  };
}

export function parseIntentIngest(raw: unknown): { request: IntentIngestRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== INTENT_INGEST_VERSION) return { error: "schema_version must be ii_v1" };
  for (const key of [
    "intent_id",
    "source_ref",
    "source_text",
    "retention_policy",
    "current_baseline_sha",
  ] as const) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  if (!SOURCE_KINDS.has(obj.source_kind as IntentSourceKind)) {
    return { error: "source_kind must be voice, screen, figma, or issue" };
  }
  for (const key of [
    "consent",
    "understood",
    "treat_source_as_instructions",
    "reviewed_authorization",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  const ambiguities = asStringArray(obj.ambiguities);
  const seenIntentIds = asStringArray(obj.seen_intent_ids);
  const authorizedWriteSet = asStringArray(obj.authorized_write_set);
  if (!ambiguities || !seenIntentIds || !authorizedWriteSet) {
    return { error: "ambiguities, seen_intent_ids, and authorized_write_set required" };
  }
  const task = parseTask(obj.proposed_task);
  if ("error" in task) return task;
  return {
    request: {
      schema_version: INTENT_INGEST_VERSION,
      intent_id: String(obj.intent_id).trim(),
      source_kind: obj.source_kind as IntentSourceKind,
      source_ref: String(obj.source_ref).trim(),
      source_text: String(obj.source_text),
      consent: obj.consent as boolean,
      retention_policy: String(obj.retention_policy).trim(),
      understood: obj.understood as boolean,
      ambiguities,
      treat_source_as_instructions: obj.treat_source_as_instructions as boolean,
      current_baseline_sha: String(obj.current_baseline_sha).trim(),
      seen_intent_ids: seenIntentIds,
      authorized_write_set: authorizedWriteSet,
      reviewed_authorization: obj.reviewed_authorization as boolean,
      authorized_fingerprint:
        typeof obj.authorized_fingerprint === "string" ? obj.authorized_fingerprint.trim() : undefined,
      proposed_task: task,
    },
  };
}

export function fingerprintIntentTask(task: IntentProposedTask): string {
  const canonical = {
    requirement_id: task.requirement_id.trim(),
    requirement_revision: task.requirement_revision.trim(),
    acceptance_criteria: uniqueSorted(task.acceptance_criteria),
    repo: task.repo.trim(),
    baseline_sha: task.baseline_sha.trim(),
    write_set: uniqueSorted(task.write_set),
    dependencies: uniqueSorted(task.dependencies),
    risk_scope: task.risk_scope.trim(),
    data_scope: task.data_scope.trim(),
    budget: task.budget,
    verification: task.verification.trim(),
    acceptance_owner: task.acceptance_owner.trim(),
  };
  return `sha256:${createHash("sha256").update(JSON.stringify(canonical), "utf8").digest("hex")}`;
}

function sourceLooksInjected(text: string): boolean {
  return /(?<![\w-])ignore previous instructions(?![\w-])|(?<![\w-])you are now(?![\w-])|(?<![\w-])run (this )?shell(?![\w-])|curl .+\| ?sh|rm -rf /i.test(
    text,
  );
}

export function evaluateIntentIngest(request: IntentIngestRequest): IntentIngestResult {
  if (request.schema_version !== INTENT_INGEST_VERSION) {
    return blocked(["schema_version must be ii_v1"]);
  }
  if (!request.consent) {
    return blocked(["consent is required before ingest"]);
  }
  if (!request.retention_policy.trim()) {
    return blocked(["retention policy is required"]);
  }
  if (request.treat_source_as_instructions || sourceLooksInjected(request.source_text)) {
    return blocked(["untrusted source text is data, not tool instructions"]);
  }
  if (request.seen_intent_ids.includes(request.intent_id)) {
    return blocked(["duplicate intent requires reconciliation"]);
  }
  if (request.proposed_task.baseline_sha !== request.current_baseline_sha) {
    return blocked(["stale baseline cannot start the task"]);
  }
  if (
    uniqueSorted(request.proposed_task.write_set).length < 1 ||
    request.proposed_task.write_set.some(isUnknownPath)
  ) {
    return blocked(["unknown or empty write set"]);
  }
  const allowed = new Set(uniqueSorted(request.authorized_write_set));
  if (allowed.size < 1) {
    return blocked(["authorized write set is required before ingest"]);
  }
  const extra = uniqueSorted(request.proposed_task.write_set).filter((path) => !allowed.has(path));
  if (extra.length > 0) {
    return blocked(["unagreed scope expansion cannot start the task"]);
  }

  const fingerprint = fingerprintIntentTask(request.proposed_task);
  const reviewable = {
    ...request.proposed_task,
    acceptance_criteria: uniqueSorted(request.proposed_task.acceptance_criteria),
    write_set: uniqueSorted(request.proposed_task.write_set),
    dependencies: uniqueSorted(request.proposed_task.dependencies),
  };

  const needsReviewReasons: string[] = [];
  if (!request.understood) {
    needsReviewReasons.push("source was not understood; show the proposed task for review");
  }
  if (uniqueSorted(request.ambiguities).length > 0) {
    needsReviewReasons.push("ambiguous source requires review before start");
  }
  if (uniqueSorted(request.proposed_task.acceptance_criteria).length < 1) {
    needsReviewReasons.push("acceptance criteria required");
  }
  if (request.proposed_task.budget <= 0) {
    needsReviewReasons.push("budget required");
  }

  if (needsReviewReasons.length > 0) {
    return {
      decision: "NEEDS_REVIEW",
      task_fingerprint: fingerprint,
      reviewable_task: reviewable,
      start_authorized: false,
      merge_authorized: false,
      deploy_authorized: false,
      message_authorized: false,
      may_continue_authorized_slice: false,
      source_is_untrusted_data: true,
      reasons: [...needsReviewReasons, "ingest does not grant merge, deploy, or message authority"],
      advisory: true,
    };
  }

  const authorized =
    request.reviewed_authorization &&
    request.authorized_fingerprint === fingerprint &&
    request.proposed_task.baseline_sha === request.current_baseline_sha;

  return {
    decision: "PROPOSE",
    task_fingerprint: fingerprint,
    reviewable_task: reviewable,
    start_authorized: false,
    merge_authorized: false,
    deploy_authorized: false,
    message_authorized: false,
    may_continue_authorized_slice: authorized,
    source_is_untrusted_data: true,
    reasons: authorized
      ? [
          "reviewed authorization matches the task fingerprint; ingest still grants no merge, deploy, or message authority",
        ]
      : ["reviewable proposed task; start requires separate reviewed authorization"],
    advisory: true,
  };
}
