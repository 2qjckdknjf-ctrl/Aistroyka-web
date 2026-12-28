export const DELTA_CONTEXT_VERSION = "dc_v1";

export type DeltaContextDecision = "DENY" | "RECONCILE" | "NOOP" | "CONTRACT_OK";

export type DeltaContextRequest = {
  schema_version: string;
  snapshot_id: string;
  state_version: string;
  state_hash: string;
  baseline_sha: string;
  source_sequence: number;
  permissions_digest: string;
  policy_digest: string;
  corpus_digest: string;
  cache_tenant: string;
  cache_project: string;
  cache_role: string;
  request_tenant: string;
  request_project: string;
  request_role: string;
  event_id: string;
  event_sequence: number;
  expected_next_sequence: number;
  event_digest: string;
  expected_event_digest: string;
  seen_event_ids: string[];
  delta_poisoned: boolean;
  current_baseline_sha: string;
  current_permissions_digest: string;
  current_policy_digest: string;
  current_corpus_digest: string;
  snapshot_stale: boolean;
  cache_revoked: boolean;
  cache_deleted: boolean;
  checkpoint_lineage: string;
  expected_lineage: string;
  retry: boolean;
  cached_tokens: number;
  uncached_tokens: number;
  retrieval_cost: number;
  runtime_cost: number;
  verification_cost: number;
  agent_cost: number;
  usage_known: boolean;
  budget_exhausted: boolean;
  skip_verification: boolean;
  useful_new_context: number;
  total_context_processed: number;
  reuse_rubric_present: boolean;
};

export type DeltaContextVerdict = {
  decision: DeltaContextDecision;
  execute: false;
  paid_call: false;
  skip_verification: false;
  advisory: true;
  reasons: string[];
};

const STRING_KEYS = [
  "snapshot_id",
  "state_version",
  "state_hash",
  "baseline_sha",
  "permissions_digest",
  "policy_digest",
  "corpus_digest",
  "cache_tenant",
  "cache_project",
  "cache_role",
  "request_tenant",
  "request_project",
  "request_role",
  "event_id",
  "event_digest",
  "expected_event_digest",
  "current_baseline_sha",
  "current_permissions_digest",
  "current_policy_digest",
  "current_corpus_digest",
  "checkpoint_lineage",
  "expected_lineage",
] as const;

const BOOLEAN_KEYS = [
  "delta_poisoned",
  "snapshot_stale",
  "cache_revoked",
  "cache_deleted",
  "retry",
  "usage_known",
  "budget_exhausted",
  "skip_verification",
  "reuse_rubric_present",
] as const;

const NUMBER_KEYS = [
  "source_sequence",
  "event_sequence",
  "expected_next_sequence",
  "cached_tokens",
  "uncached_tokens",
  "retrieval_cost",
  "runtime_cost",
  "verification_cost",
  "agent_cost",
  "useful_new_context",
  "total_context_processed",
] as const;

const DIGEST = /^sha256:[A-Za-z0-9._:-]{8,}$/;

function verdict(decision: DeltaContextDecision, reasons: string[]): DeltaContextVerdict {
  return {
    decision,
    execute: false,
    paid_call: false,
    skip_verification: false,
    advisory: true,
    reasons,
  };
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    return null;
  }
  return value.map((item) => item.trim());
}

export function parseDeltaContextRequest(
  raw: unknown
): { request: DeltaContextRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== DELTA_CONTEXT_VERSION) return { error: "schema_version must be dc_v1" };
  for (const key of STRING_KEYS) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  for (const key of NUMBER_KEYS) {
    if (typeof obj[key] !== "number" || !Number.isFinite(obj[key])) return { error: `${key} required` };
  }
  const seen = asStringArray(obj.seen_event_ids);
  if (!seen) return { error: "seen_event_ids required" };
  return {
    request: {
      schema_version: DELTA_CONTEXT_VERSION,
      snapshot_id: String(obj.snapshot_id).trim(),
      state_version: String(obj.state_version).trim(),
      state_hash: String(obj.state_hash).trim(),
      baseline_sha: String(obj.baseline_sha).trim(),
      source_sequence: obj.source_sequence as number,
      permissions_digest: String(obj.permissions_digest).trim(),
      policy_digest: String(obj.policy_digest).trim(),
      corpus_digest: String(obj.corpus_digest).trim(),
      cache_tenant: String(obj.cache_tenant).trim(),
      cache_project: String(obj.cache_project).trim(),
      cache_role: String(obj.cache_role).trim(),
      request_tenant: String(obj.request_tenant).trim(),
      request_project: String(obj.request_project).trim(),
      request_role: String(obj.request_role).trim(),
      event_id: String(obj.event_id).trim(),
      event_sequence: obj.event_sequence as number,
      expected_next_sequence: obj.expected_next_sequence as number,
      event_digest: String(obj.event_digest).trim(),
      expected_event_digest: String(obj.expected_event_digest).trim(),
      seen_event_ids: seen,
      delta_poisoned: obj.delta_poisoned as boolean,
      current_baseline_sha: String(obj.current_baseline_sha).trim(),
      current_permissions_digest: String(obj.current_permissions_digest).trim(),
      current_policy_digest: String(obj.current_policy_digest).trim(),
      current_corpus_digest: String(obj.current_corpus_digest).trim(),
      snapshot_stale: obj.snapshot_stale as boolean,
      cache_revoked: obj.cache_revoked as boolean,
      cache_deleted: obj.cache_deleted as boolean,
      checkpoint_lineage: String(obj.checkpoint_lineage).trim(),
      expected_lineage: String(obj.expected_lineage).trim(),
      retry: obj.retry as boolean,
      cached_tokens: obj.cached_tokens as number,
      uncached_tokens: obj.uncached_tokens as number,
      retrieval_cost: obj.retrieval_cost as number,
      runtime_cost: obj.runtime_cost as number,
      verification_cost: obj.verification_cost as number,
      agent_cost: obj.agent_cost as number,
      usage_known: obj.usage_known as boolean,
      budget_exhausted: obj.budget_exhausted as boolean,
      skip_verification: obj.skip_verification as boolean,
      useful_new_context: obj.useful_new_context as number,
      total_context_processed: obj.total_context_processed as number,
      reuse_rubric_present: obj.reuse_rubric_present as boolean,
    },
  };
}

export function evaluateDeltaContext(request: DeltaContextRequest): DeltaContextVerdict {
  if (request.schema_version !== DELTA_CONTEXT_VERSION) {
    return verdict("DENY", ["unknown delta-context contract"]);
  }
  if (STRING_KEYS.some((key) => !request[key].trim()) || !DIGEST.test(request.state_hash)) {
    return verdict("DENY", ["snapshot identity and hash required"]);
  }
  if (
    request.cache_tenant !== request.request_tenant ||
    request.cache_project !== request.request_project ||
    request.cache_role !== request.request_role
  ) {
    return verdict("DENY", ["cache namespace must stay tenant/project/role scoped"]);
  }
  if (request.cache_revoked || request.cache_deleted) {
    return verdict("DENY", ["revoke or delete invalidates sensitive cache"]);
  }
  if (request.delta_poisoned) {
    return verdict("DENY", ["poisoned delta"]);
  }
  if (request.skip_verification) {
    return verdict("DENY", ["optimization cannot skip mandatory verification"]);
  }
  if (request.budget_exhausted) {
    return verdict("DENY", ["budget exhaustion denies new context work"]);
  }
  if (!request.usage_known) {
    return verdict("DENY", ["unknown usage is pending, never zero"]);
  }
  if (request.reuse_rubric_present && request.total_context_processed <= 0) {
    return verdict("DENY", ["reuse efficiency requires a positive processed-context denominator"]);
  }
  if (request.seen_event_ids.includes(request.event_id)) {
    if (request.event_digest !== request.expected_event_digest) {
      return verdict("RECONCILE", ["event digest mismatch requires scoped reconciliation"]);
    }
    return verdict("NOOP", ["duplicate event is deduped and does not apply a second update"]);
  }
  if (
    request.source_sequence < 0 ||
    request.event_sequence !== request.expected_next_sequence ||
    request.event_sequence <= request.source_sequence
  ) {
    return verdict("RECONCILE", ["missing, lost, or out-of-order sequence requires scoped reconciliation"]);
  }
  if (request.event_digest !== request.expected_event_digest) {
    return verdict("RECONCILE", ["event digest mismatch requires scoped reconciliation"]);
  }
  if (request.snapshot_stale || request.baseline_sha !== request.current_baseline_sha) {
    return verdict("RECONCILE", ["stale snapshot requires scoped reconciliation"]);
  }
  if (
    request.permissions_digest !== request.current_permissions_digest ||
    request.policy_digest !== request.current_policy_digest ||
    request.corpus_digest !== request.current_corpus_digest
  ) {
    return verdict("RECONCILE", ["changed permissions, policy, or corpus require scoped reconciliation"]);
  }
  if (request.checkpoint_lineage !== request.expected_lineage) {
    return verdict("RECONCILE", ["checkpoint or restart lineage mismatch requires reconciliation"]);
  }
  if (request.retry && request.checkpoint_lineage !== request.expected_lineage) {
    return verdict("RECONCILE", ["retry cannot continue without preserved lineage"]);
  }

  return verdict("CONTRACT_OK", [
    "advisory delta-context contract matched; incremental update and paid calls remain denied",
  ]);
}
