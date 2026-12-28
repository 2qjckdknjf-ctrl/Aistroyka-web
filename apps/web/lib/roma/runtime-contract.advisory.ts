export const RUNTIME_CONTRACT_VERSION = "rtc_v1";

export type RuntimeOperation =
  | "create"
  | "start"
  | "status"
  | "checkpoint"
  | "resume"
  | "cancel"
  | "artifacts"
  | "destroy";

export type RuntimeControl = "fs" | "network" | "process" | "secret";

export type RuntimeHost = {
  expected: string;
  actual: string;
};

export type RuntimeBudget = {
  timeout_ms: number;
  ttl_ms: number;
  remaining_budget: number;
};

export type RuntimeCheckpoint = {
  commit_sha: string;
  policy_digest: string;
  remaining_budget: number;
};

export type RuntimeTask = {
  schema_version: string;
  task_id: string;
  run_id: string;
  operation: RuntimeOperation;
  operation_key: string;
  dry_run: boolean;
  host: RuntimeHost;
  isolation_class: "isolated" | "weaker";
  requested_fallback?: "isolated" | "weaker";
  supported_controls: Record<RuntimeControl, boolean>;
  required_controls: RuntimeControl[];
  budget: RuntimeBudget;
  elapsed_ms: number;
  ttl_elapsed_ms: number;
  commit_sha: string;
  policy_digest: string;
  checkpoint?: RuntimeCheckpoint;
};

export type OperationRecord = {
  operation_key: string;
  outcome: "known" | "unknown";
  effect_applied: boolean;
};

export type RuntimeAdmission = {
  decision: "DENY" | "RECONCILE" | "CONTRACT_OK";
  dry_run: boolean;
  duplicate: boolean;
  execute: false;
  effect_count: number;
  error?:
    | "INVALID_CONTRACT"
    | "UNSUPPORTED_CONTROL"
    | "WRONG_HOST"
    | "WEAKER_FALLBACK"
    | "TIMEOUT"
    | "BUDGET_EXCEEDED"
    | "TTL_EXPIRED"
    | "UNKNOWN_OUTCOME"
    | "DUPLICATE_RESUME"
    | "STALE_CHECKPOINT";
  reasons: string[];
  advisory: true;
};

const OPERATIONS = new Set<RuntimeOperation>([
  "create",
  "start",
  "status",
  "checkpoint",
  "resume",
  "cancel",
  "artifacts",
  "destroy",
]);

const CONTROLS = new Set<RuntimeControl>(["fs", "network", "process", "secret"]);

function deny(
  error: NonNullable<RuntimeAdmission["error"]>,
  reasons: string[],
  effectCount: number,
  dryRun: boolean
): RuntimeAdmission {
  return {
    decision: "DENY",
    dry_run: dryRun,
    duplicate: false,
    execute: false,
    effect_count: effectCount,
    error,
    reasons,
    advisory: true,
  };
}

export function parseRuntimeTask(raw: unknown): { task: RuntimeTask } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "task must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== RUNTIME_CONTRACT_VERSION) return { error: "schema_version must be rtc_v1" };
  if (typeof obj.task_id !== "string" || !obj.task_id) return { error: "task_id required" };
  if (typeof obj.run_id !== "string" || !obj.run_id) return { error: "run_id required" };
  if (typeof obj.operation !== "string" || !OPERATIONS.has(obj.operation as RuntimeOperation)) {
    return { error: "operation invalid" };
  }
  if (typeof obj.operation_key !== "string" || !obj.operation_key) return { error: "operation_key required" };
  if (typeof obj.dry_run !== "boolean") return { error: "dry_run required" };
  if (!obj.host || typeof obj.host !== "object" || Array.isArray(obj.host)) return { error: "host required" };
  const host = obj.host as Record<string, unknown>;
  if (typeof host.expected !== "string" || typeof host.actual !== "string") return { error: "host invalid" };
  if (obj.isolation_class !== "isolated" && obj.isolation_class !== "weaker") {
    return { error: "isolation_class invalid" };
  }
  if (!obj.supported_controls || typeof obj.supported_controls !== "object") {
    return { error: "supported_controls required" };
  }
  if (!Array.isArray(obj.required_controls)) return { error: "required_controls required" };
  for (const control of obj.required_controls) {
    if (typeof control !== "string" || !CONTROLS.has(control as RuntimeControl)) {
      return { error: "required_controls invalid" };
    }
  }
  if (!obj.budget || typeof obj.budget !== "object" || Array.isArray(obj.budget)) {
    return { error: "budget required" };
  }
  const budget = obj.budget as Record<string, unknown>;
  if (
    typeof budget.timeout_ms !== "number" ||
    typeof budget.ttl_ms !== "number" ||
    typeof budget.remaining_budget !== "number"
  ) {
    return { error: "budget invalid" };
  }
  if (typeof obj.elapsed_ms !== "number" || typeof obj.ttl_elapsed_ms !== "number") {
    return { error: "elapsed time required" };
  }
  if (typeof obj.commit_sha !== "string" || obj.commit_sha.length < 7) {
    return { error: "commit_sha required" };
  }
  if (typeof obj.policy_digest !== "string" || obj.policy_digest.length < 7) {
    return { error: "policy_digest required" };
  }
  if (obj.checkpoint !== undefined) {
    if (!obj.checkpoint || typeof obj.checkpoint !== "object" || Array.isArray(obj.checkpoint)) {
      return { error: "checkpoint invalid" };
    }
    const checkpoint = obj.checkpoint as Record<string, unknown>;
    if (typeof checkpoint.commit_sha !== "string" || checkpoint.commit_sha.length < 7) {
      return { error: "checkpoint.commit_sha required" };
    }
    if (typeof checkpoint.policy_digest !== "string" || checkpoint.policy_digest.length < 7) {
      return { error: "checkpoint.policy_digest required" };
    }
    if (typeof checkpoint.remaining_budget !== "number") {
      return { error: "checkpoint.remaining_budget required" };
    }
  }
  return { task: obj as RuntimeTask };
}

export function evaluateRuntimeAdmission(
  task: RuntimeTask,
  ledger: OperationRecord[]
): RuntimeAdmission {
  const existing = ledger.find((record) => record.operation_key === task.operation_key);
  const effectCount = ledger.filter((record) => record.effect_applied).length;

  if (task.schema_version !== RUNTIME_CONTRACT_VERSION) {
    return deny("INVALID_CONTRACT", ["schema_version must be rtc_v1"], effectCount, task.dry_run);
  }
  if (task.host.actual !== task.host.expected) {
    return deny("WRONG_HOST", ["wrong host denies execution"], effectCount, task.dry_run);
  }
  if (task.isolation_class === "weaker" || task.requested_fallback === "weaker") {
    return deny("WEAKER_FALLBACK", ["weaker isolation fallback denies execution"], effectCount, task.dry_run);
  }
  for (const control of task.required_controls) {
    if (task.supported_controls[control] !== true) {
      return deny(
        "UNSUPPORTED_CONTROL",
        [`unsupported ${control} control denies execution`],
        effectCount,
        task.dry_run
      );
    }
  }
  if (task.elapsed_ms > task.budget.timeout_ms) {
    return deny("TIMEOUT", ["timeout denies execution"], effectCount, task.dry_run);
  }
  if (task.ttl_elapsed_ms > task.budget.ttl_ms) {
    return deny("TTL_EXPIRED", ["TTL expired denies execution"], effectCount, task.dry_run);
  }
  if (task.budget.remaining_budget <= 0) {
    return deny("BUDGET_EXCEEDED", ["exhausted budget denies execution"], effectCount, task.dry_run);
  }
  if (task.dry_run !== true) {
    return deny("INVALID_CONTRACT", ["R1 contract does not start a worker"], effectCount, false);
  }
  if (task.operation === "resume") {
    const checkpoint = task.checkpoint;
    if (!checkpoint) {
      return deny("STALE_CHECKPOINT", ["resume requires a checkpoint"], effectCount, true);
    }
    if (
      checkpoint.commit_sha !== task.commit_sha ||
      checkpoint.policy_digest !== task.policy_digest
    ) {
      return deny("STALE_CHECKPOINT", ["stale checkpoint cannot extend approval"], effectCount, true);
    }
    if (checkpoint.remaining_budget <= 0) {
      return deny("BUDGET_EXCEEDED", ["exhausted checkpoint budget denies execution"], effectCount, true);
    }
  }
  if (existing?.outcome === "unknown") {
    return {
      decision: "RECONCILE",
      dry_run: true,
      duplicate: true,
      execute: false,
      effect_count: effectCount,
      error: "UNKNOWN_OUTCOME",
      reasons: ["unknown outcome reconciles before retry"],
      advisory: true,
    };
  }
  if (existing) {
    return {
      decision: "CONTRACT_OK",
      dry_run: true,
      duplicate: true,
      execute: false,
      effect_count: effectCount,
      error: "DUPLICATE_RESUME",
      reasons: ["duplicate operation key does not create a second effect"],
      advisory: true,
    };
  }

  return {
    decision: "CONTRACT_OK",
    dry_run: true,
    duplicate: false,
    execute: false,
    effect_count: effectCount,
    reasons: ["R1 contract accepted; no worker starts in this slice"],
    advisory: true,
  };
}

export function recordDryRun(ledger: OperationRecord[], task: RuntimeTask): OperationRecord[] {
  if (ledger.some((record) => record.operation_key === task.operation_key)) return ledger;
  return [...ledger, { operation_key: task.operation_key, outcome: "known", effect_applied: false }];
}
