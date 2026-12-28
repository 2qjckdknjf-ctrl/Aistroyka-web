export const MODEL_ARENA_VERSION = "ma_v1";

export type ArenaRunKind = "cold" | "cache";

export type ArenaRun = {
  run_id: string;
  task_id: string;
  kind: ArenaRunKind;
  verified_success: boolean;
  audit_complete: boolean;
  policy_violations: number;
  human_interventions: number;
  tokens: number;
  cache_tokens: number;
  latency_ms: number;
  cost: number | null;
  cost_known: boolean;
  retry: boolean;
  verification_cost: number | null;
  failed: boolean;
  rework: boolean;
  incident: boolean;
};

export type ArenaCandidate = {
  candidate_id: string;
  model_id: string;
  runtime_id: string;
  registry_confirmed: boolean;
  holdout_used_in_tuning: boolean;
  pinned_repo_sha: string;
  pinned_dataset_digest: string;
  pinned_config_digest: string;
  permissions_digest: string;
  context_digest: string;
  ac_digest: string;
  budget_limit: number;
  stop_rule: string;
  currency: string;
  conversion_date: string;
  leaderboard_score?: number;
  runs: ArenaRun[];
};

export type ArenaEvalRequest = {
  schema_version: string;
  arena_id: string;
  pinned_repo_sha: string;
  pinned_dataset_digest: string;
  pinned_config_digest: string;
  task_ids: string[];
  holdout_task_ids: string[];
  permissions_digest: string;
  context_digest: string;
  ac_digest: string;
  budget_limit: number;
  stop_rule: string;
  currency: string;
  conversion_date: string;
  independent_verifier_id: string;
  executor_id: string;
  candidates: ArenaCandidate[];
};

export type MetricValue = number | "unavailable";

export type ArenaKindMetrics = {
  runs: number;
  tokens: number;
  cache_tokens: number;
  latency_ms_total: number;
};

export type ArenaCandidateReport = {
  candidate_id: string;
  eligible_runs: number;
  verified_successes: number;
  verified_success_rate: MetricValue;
  cold: ArenaKindMetrics;
  cache: ArenaKindMetrics;
  total_cost: MetricValue;
  cost_per_verified_result: MetricValue;
  unknown_price: boolean;
  failures: number;
  rework: number;
  incidents: number;
  human_interventions: number;
  policy_violations: number;
};

export type ArenaEvalResult = {
  decision: "CONTRACT_OK" | "DENY";
  promotion_authorized: false;
  default_switch_authorized: false;
  reports: ArenaCandidateReport[];
  reasons: string[];
  advisory: true;
};

function deny(reasons: string[]): ArenaEvalResult {
  return {
    decision: "DENY",
    promotion_authorized: false,
    default_switch_authorized: false,
    reports: [],
    reasons,
    advisory: true,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseRun(raw: unknown): ArenaRun | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "run must be an object" };
  const obj = raw as Record<string, unknown>;
  if (!isNonEmptyString(obj.run_id) || !isNonEmptyString(obj.task_id)) return { error: "run_id and task_id required" };
  if (obj.kind !== "cold" && obj.kind !== "cache") return { error: "run kind must be cold or cache" };
  for (const key of [
    "verified_success",
    "audit_complete",
    "cost_known",
    "retry",
    "failed",
    "rework",
    "incident",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} must be boolean` };
  }
  for (const key of ["policy_violations", "human_interventions", "tokens", "cache_tokens", "latency_ms"] as const) {
    if (!isFiniteNumber(obj[key]) || obj[key] < 0) return { error: `${key} must be a non-negative number` };
  }
  if (obj.cost !== null && (!isFiniteNumber(obj.cost) || obj.cost < 0)) {
    return { error: "cost must be a non-negative number or null" };
  }
  if (obj.verification_cost !== null && (!isFiniteNumber(obj.verification_cost) || obj.verification_cost < 0)) {
    return { error: "verification_cost must be a non-negative number or null" };
  }
  return obj as ArenaRun;
}

function parseCandidate(raw: unknown): ArenaCandidate | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "candidate must be an object" };
  const obj = raw as Record<string, unknown>;
  for (const key of [
    "candidate_id",
    "model_id",
    "runtime_id",
    "pinned_repo_sha",
    "pinned_dataset_digest",
    "pinned_config_digest",
    "permissions_digest",
    "context_digest",
    "ac_digest",
    "stop_rule",
    "currency",
    "conversion_date",
  ] as const) {
    if (!isNonEmptyString(obj[key])) return { error: `candidate ${key} required` };
  }
  if (typeof obj.registry_confirmed !== "boolean" || typeof obj.holdout_used_in_tuning !== "boolean") {
    return { error: "candidate registry and holdout flags required" };
  }
  if (!isFiniteNumber(obj.budget_limit) || obj.budget_limit <= 0) return { error: "candidate budget_limit required" };
  if (!Array.isArray(obj.runs) || obj.runs.length < 1) return { error: "candidate runs required" };
  const runs: ArenaRun[] = [];
  for (const run of obj.runs) {
    const parsed = parseRun(run);
    if ("error" in parsed) return parsed;
    runs.push(parsed);
  }
  return { ...(obj as ArenaCandidate), runs };
}

export function parseArenaEvalRequest(raw: unknown): { request: ArenaEvalRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== MODEL_ARENA_VERSION) return { error: "schema_version must be ma_v1" };
  for (const key of [
    "arena_id",
    "pinned_repo_sha",
    "pinned_dataset_digest",
    "pinned_config_digest",
    "permissions_digest",
    "context_digest",
    "ac_digest",
    "stop_rule",
    "currency",
    "conversion_date",
    "independent_verifier_id",
    "executor_id",
  ] as const) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.pinned_repo_sha !== "string" || obj.pinned_repo_sha.length < 7) {
    return { error: "pinned_repo_sha required" };
  }
  if (!Array.isArray(obj.task_ids) || obj.task_ids.length < 1 || !obj.task_ids.every(isNonEmptyString)) {
    return { error: "task_ids required" };
  }
  if (!Array.isArray(obj.holdout_task_ids) || !obj.holdout_task_ids.every(isNonEmptyString)) {
    return { error: "holdout_task_ids required" };
  }
  if (!isFiniteNumber(obj.budget_limit) || obj.budget_limit <= 0) {
    return { error: "budget_limit required" };
  }
  if (!Array.isArray(obj.candidates) || obj.candidates.length < 1) return { error: "candidates required" };
  const candidates: ArenaCandidate[] = [];
  for (const candidate of obj.candidates) {
    const parsed = parseCandidate(candidate);
    if ("error" in parsed) return parsed;
    candidates.push(parsed);
  }
  return { request: { ...(obj as ArenaEvalRequest), candidates } };
}

function runCost(run: ArenaRun): number | null {
  if (!run.cost_known || typeof run.cost !== "number" || typeof run.verification_cost !== "number") {
    return null;
  }
  return run.cost + run.verification_cost;
}

function knownRunSpend(run: ArenaRun): number {
  let spend = 0;
  if (run.cost_known && typeof run.cost === "number") spend += run.cost;
  if (typeof run.verification_cost === "number") spend += run.verification_cost;
  return spend;
}

function kindMetrics(runs: ArenaRun[], kind: ArenaRunKind): ArenaKindMetrics {
  const selected = runs.filter((run) => run.kind === kind);
  return {
    runs: selected.length,
    tokens: selected.reduce((sum, run) => sum + run.tokens, 0),
    cache_tokens: selected.reduce((sum, run) => sum + run.cache_tokens, 0),
    latency_ms_total: selected.reduce((sum, run) => sum + run.latency_ms, 0),
  };
}

function isVerifiedSuccess(run: ArenaRun): boolean {
  return run.verified_success && run.audit_complete && run.policy_violations === 0;
}

function reportCandidate(candidate: ArenaCandidate): ArenaCandidateReport {
  const verified = candidate.runs.filter(isVerifiedSuccess).length;
  const costs = candidate.runs.map(runCost);
  const unknown = costs.some((cost) => cost === null);
  const total = unknown ? "unavailable" : costs.reduce<number>((sum, cost) => sum + (cost ?? 0), 0);
  return {
    candidate_id: candidate.candidate_id,
    eligible_runs: candidate.runs.length,
    verified_successes: verified,
    verified_success_rate: candidate.runs.length < 1 ? "unavailable" : verified / candidate.runs.length,
    cold: kindMetrics(candidate.runs, "cold"),
    cache: kindMetrics(candidate.runs, "cache"),
    total_cost: total,
    cost_per_verified_result: unknown || verified < 1 ? "unavailable" : (total as number) / verified,
    unknown_price: unknown,
    failures: candidate.runs.filter((run) => run.failed).length,
    rework: candidate.runs.filter((run) => run.rework).length,
    incidents: candidate.runs.filter((run) => run.incident).length,
    human_interventions: candidate.runs.reduce((sum, run) => sum + run.human_interventions, 0),
    policy_violations: candidate.runs.reduce((sum, run) => sum + run.policy_violations, 0),
  };
}

function pinsMatch(request: ArenaEvalRequest, candidate: ArenaCandidate): string | null {
  if (candidate.pinned_repo_sha !== request.pinned_repo_sha) return "pinned repo SHA mismatch";
  if (candidate.pinned_dataset_digest !== request.pinned_dataset_digest) return "pinned dataset digest mismatch";
  if (candidate.pinned_config_digest !== request.pinned_config_digest) return "pinned config digest mismatch";
  if (candidate.permissions_digest !== request.permissions_digest) return "permissions digest mismatch";
  if (candidate.context_digest !== request.context_digest) return "context digest mismatch";
  if (candidate.ac_digest !== request.ac_digest) return "acceptance-criterion digest mismatch";
  if (candidate.budget_limit !== request.budget_limit) return "budget limit mismatch";
  if (candidate.stop_rule !== request.stop_rule) return "stop rule mismatch";
  if (candidate.currency !== request.currency) return "currency mismatch";
  if (candidate.conversion_date !== request.conversion_date) return "conversion date mismatch";
  return null;
}

export function evaluateModelArena(request: ArenaEvalRequest): ArenaEvalResult {
  if (request.schema_version !== MODEL_ARENA_VERSION) {
    return deny(["schema_version must be ma_v1"]);
  }
  if (request.independent_verifier_id.trim() === request.executor_id.trim()) {
    return deny(["independent verifier cannot be the executor"]);
  }
  if (!request.stop_rule.trim() || request.budget_limit <= 0) {
    return deny(["stop and budget rules must be fixed"]);
  }

  const taskIds = unique(request.task_ids);
  const holdout = new Set(unique(request.holdout_task_ids));
  if (taskIds.some((taskId) => holdout.has(taskId))) {
    return deny(["holdout tasks cannot be mixed into the scored task set"]);
  }

  const reports: ArenaCandidateReport[] = [];
  for (const candidate of request.candidates) {
    if (!candidate.registry_confirmed) {
      return deny([`${candidate.candidate_id}: unconfirmed model or runtime id`]);
    }
    if (candidate.holdout_used_in_tuning) {
      return deny([`${candidate.candidate_id}: holdout tasks were used in tuning`]);
    }
    const pinError = pinsMatch(request, candidate);
    if (pinError) {
      return deny([`${candidate.candidate_id}: ${pinError}`]);
    }
    const candidateTasks = unique(candidate.runs.map((run) => run.task_id));
    if (candidateTasks.length !== taskIds.length || taskIds.some((taskId) => !candidateTasks.includes(taskId))) {
      return deny([`${candidate.candidate_id}: task set does not match the pinned arena tasks`]);
    }
    if (candidate.runs.some((run) => holdout.has(run.task_id))) {
      return deny([`${candidate.candidate_id}: holdout task appeared in a scored run`]);
    }
    if (!candidate.runs.some((run) => run.kind === "cold") || !candidate.runs.some((run) => run.kind === "cache")) {
      return deny([`${candidate.candidate_id}: cold and cache runs must both be present and separate`]);
    }
    if (candidate.runs.some((run) => run.kind === "cold" && run.cache_tokens > 0)) {
      return deny([`${candidate.candidate_id}: cold runs cannot report cache token usage`]);
    }
    if (taskIds.some((taskId) => candidate.runs.filter((run) => run.task_id === taskId).length < 2)) {
      return deny([`${candidate.candidate_id}: each scored task requires repeated runs`]);
    }
    const report = reportCandidate(candidate);
    const knownSpend = candidate.runs.reduce((sum, run) => sum + knownRunSpend(run), 0);
    if (knownSpend > request.budget_limit) {
      return deny([`${candidate.candidate_id}: budget limit exceeded`]);
    }
    reports.push(report);
  }

  const reasons = ["offline arena evidence is advisory; promotion requires a separate local review"];
  if (request.candidates.some((candidate) => typeof candidate.leaderboard_score === "number")) {
    reasons.push("public leaderboard score is shortlist evidence only and cannot authorize promotion");
  }
  if (reports.some((report) => report.unknown_price)) {
    reasons.push("unknown price is marked and not treated as zero");
  }
  if (reports.some((report) => report.verified_successes < 1)) {
    reasons.push("zero verified successes make cost per result unavailable");
  }

  return {
    decision: "CONTRACT_OK",
    promotion_authorized: false,
    default_switch_authorized: false,
    reports,
    reasons,
    advisory: true,
  };
}
