import { createHash } from "node:crypto";

export const OBSERVER_DAG_VERSION = "od_v1";

export type TaskDagStatus =
  | "READY"
  | "RUNNING"
  | "WAITING_CI"
  | "WAITING_APPROVAL"
  | "BLOCKED"
  | "FAILED"
  | "CANCELLED"
  | "DONE";

export type ObserverEventType =
  | "enqueue"
  | "start"
  | "ci_waiting"
  | "ci_passed"
  | "approval_waiting"
  | "approved"
  | "fail"
  | "cancel"
  | "revoke"
  | "recover"
  | "unknown_effect"
  | "reconcile";

export type ObserverDecision = "ACCEPT" | "DENY" | "RECONCILE" | "NOOP";

export type ObserverEvent = {
  schema_version: string;
  event_id: string;
  source: string;
  tenant_id: string;
  commit_sha: string;
  check: string;
  occurred_at: string;
  digest: string;
  task_id: string;
  type: ObserverEventType;
  sequence: number;
  lease_owner?: string;
  fence_token?: number;
  write_set?: string[];
  trusted?: boolean;
};

export type TaskDagState = {
  task_id: string;
  tenant_id: string;
  status: TaskDagStatus;
  commit_sha: string;
  lease_owner: string | null;
  fence_token: number;
  write_set: string[];
  seen_event_ids: string[];
  last_sequence: number;
  unknown_effect: boolean;
};

export type ObserverContext = {
  expected_source: string;
  expected_check: string;
  expected_tenant_id: string;
  expected_commit_sha: string;
  current_fence_token: number;
  running_write_sets: string[][];
  now: string;
  max_age_ms: number;
};

export type ObserverResult = {
  decision: ObserverDecision;
  status: TaskDagStatus;
  authorize_work: false;
  merge_or_done: false;
  state: TaskDagState;
  reasons: string[];
  advisory: true;
};

const STATUSES = new Set<TaskDagStatus>([
  "READY",
  "RUNNING",
  "WAITING_CI",
  "WAITING_APPROVAL",
  "BLOCKED",
  "FAILED",
  "CANCELLED",
  "DONE",
]);

const EVENT_TYPES = new Set<ObserverEventType>([
  "enqueue",
  "start",
  "ci_waiting",
  "ci_passed",
  "approval_waiting",
  "approved",
  "fail",
  "cancel",
  "revoke",
  "recover",
  "unknown_effect",
  "reconcile",
]);

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

function cloneState(state: TaskDagState): TaskDagState {
  return {
    ...state,
    write_set: [...state.write_set],
    seen_event_ids: [...state.seen_event_ids],
  };
}

export function digestObserverEvent(
  event: Omit<ObserverEvent, "digest"> & { digest?: string }
): string {
  const canonical = [
    event.event_id,
    event.source,
    event.tenant_id,
    event.commit_sha,
    event.check,
    event.occurred_at,
    event.task_id,
    event.type,
    String(event.sequence),
  ].join("|");
  return `sha256:${createHash("sha256").update(canonical, "utf8").digest("hex")}`;
}

export function parseObserverEvent(raw: unknown): { event: ObserverEvent } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "event must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== OBSERVER_DAG_VERSION) return { error: "schema_version must be od_v1" };
  for (const key of [
    "event_id",
    "source",
    "tenant_id",
    "commit_sha",
    "check",
    "occurred_at",
    "digest",
    "task_id",
  ] as const) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  if (typeof obj.type !== "string" || !EVENT_TYPES.has(obj.type as ObserverEventType)) {
    return { error: "type invalid" };
  }
  if (typeof obj.sequence !== "number" || !Number.isInteger(obj.sequence) || obj.sequence < 1) {
    return { error: "sequence required" };
  }
  return { event: obj as ObserverEvent };
}

function result(
  decision: ObserverDecision,
  state: TaskDagState,
  reasons: string[]
): ObserverResult {
  return {
    decision,
    status: state.status,
    authorize_work: false,
    merge_or_done: false,
    state,
    reasons,
    advisory: true,
  };
}

function writeSetsConflict(left: string[], right: string[]): boolean {
  const rightSet = new Set(uniqueSorted(right));
  return uniqueSorted(left).some((path) => rightSet.has(path));
}

function nextStatus(current: TaskDagStatus, type: ObserverEventType): TaskDagStatus | { error: string } {
  switch (type) {
    case "enqueue":
      if (current === "READY") return "READY";
      if (current === "WAITING_CI") return "WAITING_CI";
      return { error: "enqueue not allowed" };
    case "start":
      return current === "READY" ? "RUNNING" : { error: "start requires READY" };
    case "ci_waiting":
      return current === "RUNNING" ? "WAITING_CI" : { error: "ci_waiting requires RUNNING" };
    case "ci_passed":
      return current === "WAITING_CI" ? "READY" : { error: "ci_passed requires WAITING_CI" };
    case "approval_waiting":
      return current === "RUNNING" || current === "READY" ? "WAITING_APPROVAL" : { error: "approval_waiting invalid" };
    case "approved":
      return current === "WAITING_APPROVAL" ? "READY" : { error: "approved requires WAITING_APPROVAL" };
    case "fail":
      return current === "DONE" || current === "CANCELLED" ? { error: "terminal task cannot fail" } : "FAILED";
    case "cancel":
    case "revoke":
      return current === "DONE" ? { error: "DONE cannot cancel" } : "CANCELLED";
    case "recover":
      return current === "RUNNING" || current === "FAILED" || current === "BLOCKED" ? "READY" : { error: "recover invalid" };
    case "unknown_effect":
      return current;
    case "reconcile":
      return current === "BLOCKED" ? "READY" : current;
    default: {
      const exhaustive: never = type;
      return exhaustive;
    }
  }
}

export function applyObserverEvent(
  state: TaskDagState,
  event: ObserverEvent,
  ctx: ObserverContext
): ObserverResult {
  if (!STATUSES.has(state.status)) {
    return result("DENY", state, ["unknown task status"]);
  }
  if (event.schema_version !== OBSERVER_DAG_VERSION) {
    return result("DENY", state, ["schema_version must be od_v1"]);
  }
  if (event.trusted !== true) {
    return result("DENY", state, ["untrusted or forged event cannot authorize work"]);
  }
  if (digestObserverEvent(event) !== event.digest) {
    return result("DENY", state, ["forged event digest cannot authorize work"]);
  }
  if (!ctx.expected_source.trim() || event.source !== ctx.expected_source) {
    return result("DENY", state, ["event source mismatch cannot authorize work"]);
  }
  if (!ctx.expected_check.trim() || event.check !== ctx.expected_check) {
    return result("DENY", state, ["check name mismatch cannot authorize work"]);
  }
  if (event.tenant_id !== ctx.expected_tenant_id || event.tenant_id !== state.tenant_id) {
    return result("DENY", state, ["tenant mismatch"]);
  }
  if (event.task_id !== state.task_id) {
    return result("DENY", state, ["task mismatch"]);
  }
  if (event.commit_sha !== ctx.expected_commit_sha || event.commit_sha !== state.commit_sha) {
    return result("DENY", state, ["stale event SHA cannot authorize work"]);
  }
  const occurredAt = Date.parse(event.occurred_at);
  const now = Date.parse(ctx.now);
  if (!Number.isFinite(occurredAt) || !Number.isFinite(now) || !(ctx.max_age_ms > 0)) {
    return result("DENY", state, ["event freshness cannot be verified"]);
  }
  if (occurredAt > now || now - occurredAt > ctx.max_age_ms) {
    return result("DENY", state, ["stale or future event cannot authorize work"]);
  }
  if (state.seen_event_ids.includes(event.event_id)) {
    return result("NOOP", state, ["replayed event_id does not change state"]);
  }
  if (event.sequence !== state.last_sequence + 1) {
    return result("DENY", state, ["out-of-order event cannot authorize work"]);
  }
  if (
    state.unknown_effect &&
    event.type !== "reconcile" &&
    event.type !== "revoke" &&
    event.type !== "cancel" &&
    event.type !== "fail"
  ) {
    return result("RECONCILE", state, ["unknown effect reconciles before retry"]);
  }

  if (event.type === "start") {
    if ((event.fence_token ?? 0) !== ctx.current_fence_token || (event.fence_token ?? 0) < state.fence_token) {
      return result("DENY", state, ["stale lease or fence cannot authorize work"]);
    }
    if (!event.lease_owner?.trim()) {
      return result("DENY", state, ["lease owner required"]);
    }
    const writeSet = uniqueSorted(event.write_set ?? state.write_set);
    if (ctx.running_write_sets.some((running) => writeSetsConflict(writeSet, running))) {
      if (state.status !== "READY") {
        return result("DENY", state, ["start requires READY"]);
      }
      const blocked = cloneState(state);
      blocked.status = "BLOCKED";
      blocked.seen_event_ids.push(event.event_id);
      blocked.last_sequence = event.sequence;
      return result("ACCEPT", blocked, ["write-set conflict blocks the task"]);
    }
  }

  const advanced = nextStatus(state.status, event.type);
  if (typeof advanced !== "string") {
    return result("DENY", state, [advanced.error]);
  }

  const next = cloneState(state);
  next.status = advanced;
  next.seen_event_ids.push(event.event_id);
  next.last_sequence = event.sequence;
  if (event.type === "start") {
    next.lease_owner = event.lease_owner ?? null;
    next.fence_token = event.fence_token ?? next.fence_token;
    next.write_set = uniqueSorted(event.write_set ?? next.write_set);
  }
  if (event.type === "unknown_effect") {
    next.unknown_effect = true;
    return result("RECONCILE", next, ["unknown effect reconciles before retry"]);
  }
  if (event.type === "reconcile") {
    next.unknown_effect = false;
    if (state.unknown_effect && state.status === "RUNNING") {
      next.status = "READY";
    }
  }
  if (event.type === "ci_passed") {
    return result("ACCEPT", next, ["CI event requeues the task; it does not mark DONE or merge"]);
  }
  if (event.type === "recover") {
    return result("ACCEPT", next, ["recovery reruns fresh checks; it does not auto-DONE or merge"]);
  }
  return result("ACCEPT", next, ["advisory observer event accepted; no worker starts"]);
}
