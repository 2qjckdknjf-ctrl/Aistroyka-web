export const SCHEDULER_DAG_VERSION = "sch_v1";

export type SchedulerTaskStatus =
  | "READY"
  | "RUNNING"
  | "WAITING_CI"
  | "WAITING_APPROVAL"
  | "BLOCKED"
  | "FAILED"
  | "CANCELLED"
  | "DONE";

export type SchedulerActionType =
  | "wait_ci"
  | "wait_approval"
  | "approved"
  | "dispatch"
  | "ci_passed"
  | "resume";

export type SchedulerDecision = "DENY" | "BLOCKED" | "CONTRACT_OK";

export type SchedulerTask = {
  task_id: string;
  status: SchedulerTaskStatus;
  dependencies: string[];
  write_set: string[];
  remaining_budget: number;
  lease_owner: string | null;
  authorized: boolean;
  repo: string;
  head_sha: string;
  retry_count: number;
  max_retries: number;
};

export type SchedulerWorker = {
  worker_id: string;
  current_task_id: string | null;
};

export type SchedulerDag = {
  schema_version: string;
  worker: SchedulerWorker;
  aggregate_budget: number;
  tasks: SchedulerTask[];
  expected_repo: string;
  current_head_sha: string;
  required_checks: string[];
  current_run_id: string;
  dag_revision: string;
  policy_revision: string;
  approved_dag_revision: string;
  approved_policy_revision: string;
  seen_event_ids: string[];
};

export type SchedulerAction = {
  type: SchedulerActionType;
  task_id: string;
  worker_id: string;
  repo?: string;
  head_sha?: string;
  checks?: string[];
  run_id?: string;
  superseded?: boolean;
  event_id?: string;
};

export type SchedulerVerdict = {
  decision: SchedulerDecision;
  execute: false;
  worker_started: false;
  merge_authorized: false;
  worker_released: boolean;
  dag: SchedulerDag;
  reasons: string[];
  advisory: true;
};

const STATUSES = new Set<SchedulerTaskStatus>([
  "READY",
  "RUNNING",
  "WAITING_CI",
  "WAITING_APPROVAL",
  "BLOCKED",
  "FAILED",
  "CANCELLED",
  "DONE",
]);

const ACTIONS = new Set<SchedulerActionType>([
  "wait_ci",
  "wait_approval",
  "approved",
  "dispatch",
  "ci_passed",
  "resume",
]);

function cloneDag(dag: SchedulerDag): SchedulerDag {
  return {
    schema_version: dag.schema_version,
    worker: { ...dag.worker },
    aggregate_budget: dag.aggregate_budget,
    expected_repo: dag.expected_repo,
    current_head_sha: dag.current_head_sha,
    required_checks: [...dag.required_checks],
    current_run_id: dag.current_run_id,
    dag_revision: dag.dag_revision,
    policy_revision: dag.policy_revision,
    approved_dag_revision: dag.approved_dag_revision,
    approved_policy_revision: dag.approved_policy_revision,
    seen_event_ids: [...dag.seen_event_ids],
    tasks: dag.tasks.map((task) => ({
      ...task,
      dependencies: [...task.dependencies],
      write_set: [...task.write_set],
    })),
  };
}

function verdict(
  decision: SchedulerDecision,
  dag: SchedulerDag,
  reasons: string[],
  workerReleased: boolean
): SchedulerVerdict {
  return {
    decision,
    execute: false,
    worker_started: false,
    merge_authorized: false,
    worker_released: workerReleased,
    dag,
    reasons,
    advisory: true,
  };
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

function writeSetsConflict(left: string[], right: string[]): boolean {
  const rightSet = new Set(uniqueSorted(right));
  return uniqueSorted(left).some((path) => rightSet.has(path));
}

function findTask(dag: SchedulerDag, taskId: string): SchedulerTask | undefined {
  return dag.tasks.find((task) => task.task_id === taskId);
}

function parseTask(raw: unknown): SchedulerTask | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "task must be an object" };
  const obj = raw as Record<string, unknown>;
  if (typeof obj.task_id !== "string" || !obj.task_id.trim()) return { error: "task_id required" };
  if (typeof obj.status !== "string" || !STATUSES.has(obj.status as SchedulerTaskStatus)) {
    return { error: "status invalid" };
  }
  if (!Array.isArray(obj.dependencies) || obj.dependencies.some((item) => typeof item !== "string")) {
    return { error: "dependencies invalid" };
  }
  if (!Array.isArray(obj.write_set) || obj.write_set.some((item) => typeof item !== "string")) {
    return { error: "write_set invalid" };
  }
  if (typeof obj.remaining_budget !== "number") return { error: "remaining_budget required" };
  if (obj.lease_owner !== null && typeof obj.lease_owner !== "string") {
    return { error: "lease_owner invalid" };
  }
  if (typeof obj.authorized !== "boolean") return { error: "authorized required" };
  if (typeof obj.repo !== "string" || !obj.repo.trim()) return { error: "repo required" };
  if (typeof obj.head_sha !== "string" || !obj.head_sha.trim()) return { error: "head_sha required" };
  if (typeof obj.retry_count !== "number" || !Number.isInteger(obj.retry_count) || obj.retry_count < 0) {
    return { error: "retry_count required" };
  }
  if (typeof obj.max_retries !== "number" || !Number.isInteger(obj.max_retries) || obj.max_retries < 0) {
    return { error: "max_retries required" };
  }
  return {
    task_id: obj.task_id,
    status: obj.status as SchedulerTaskStatus,
    dependencies: uniqueSorted(obj.dependencies as string[]),
    write_set: uniqueSorted(obj.write_set as string[]),
    remaining_budget: obj.remaining_budget,
    lease_owner: obj.lease_owner as string | null,
    authorized: obj.authorized,
    repo: obj.repo,
    head_sha: obj.head_sha,
    retry_count: obj.retry_count,
    max_retries: obj.max_retries,
  };
}

export function parseSchedulerDag(raw: unknown): { dag: SchedulerDag } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "dag must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== SCHEDULER_DAG_VERSION) return { error: "schema_version must be sch_v1" };
  if (!obj.worker || typeof obj.worker !== "object" || Array.isArray(obj.worker)) {
    return { error: "worker required" };
  }
  const worker = obj.worker as Record<string, unknown>;
  if (typeof worker.worker_id !== "string" || !worker.worker_id.trim()) {
    return { error: "worker_id required" };
  }
  if (worker.current_task_id !== null && typeof worker.current_task_id !== "string") {
    return { error: "current_task_id invalid" };
  }
  if (typeof obj.aggregate_budget !== "number") return { error: "aggregate_budget required" };
  for (const key of [
    "expected_repo",
    "current_head_sha",
    "current_run_id",
    "dag_revision",
    "policy_revision",
    "approved_dag_revision",
    "approved_policy_revision",
  ] as const) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  if (!Array.isArray(obj.required_checks) || obj.required_checks.length < 1 || obj.required_checks.some((item) => typeof item !== "string" || !item.trim())) {
    return { error: "required_checks required" };
  }
  if (!Array.isArray(obj.seen_event_ids) || obj.seen_event_ids.some((item) => typeof item !== "string")) {
    return { error: "seen_event_ids required" };
  }
  if (!Array.isArray(obj.tasks) || obj.tasks.length < 1) return { error: "tasks required" };
  const tasks: SchedulerTask[] = [];
  for (const item of obj.tasks) {
    const task = parseTask(item);
    if ("error" in task) return task;
    tasks.push(task);
  }
  return {
    dag: {
      schema_version: SCHEDULER_DAG_VERSION,
      worker: {
        worker_id: worker.worker_id,
        current_task_id: (worker.current_task_id as string | null) ?? null,
      },
      aggregate_budget: obj.aggregate_budget,
      expected_repo: obj.expected_repo as string,
      current_head_sha: obj.current_head_sha as string,
      required_checks: uniqueSorted(obj.required_checks as string[]),
      current_run_id: obj.current_run_id as string,
      dag_revision: obj.dag_revision as string,
      policy_revision: obj.policy_revision as string,
      approved_dag_revision: obj.approved_dag_revision as string,
      approved_policy_revision: obj.approved_policy_revision as string,
      seen_event_ids: uniqueSorted(obj.seen_event_ids as string[]),
      tasks,
    },
  };
}

export function parseSchedulerAction(raw: unknown): { action: SchedulerAction } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "action must be an object" };
  const obj = raw as Record<string, unknown>;
  if (typeof obj.type !== "string" || !ACTIONS.has(obj.type as SchedulerActionType)) {
    return { error: "type invalid" };
  }
  if (typeof obj.task_id !== "string" || !obj.task_id.trim()) return { error: "task_id required" };
  if (typeof obj.worker_id !== "string" || !obj.worker_id.trim()) return { error: "worker_id required" };
  const action: SchedulerAction = {
    type: obj.type as SchedulerActionType,
    task_id: obj.task_id,
    worker_id: obj.worker_id,
  };
  if (action.type === "ci_passed") {
    if (typeof obj.repo !== "string" || !obj.repo.trim()) return { error: "ci repo required" };
    if (typeof obj.head_sha !== "string" || !obj.head_sha.trim()) return { error: "ci head_sha required" };
    if (!Array.isArray(obj.checks) || obj.checks.some((item) => typeof item !== "string")) {
      return { error: "ci checks required" };
    }
    if (typeof obj.run_id !== "string" || !obj.run_id.trim()) return { error: "ci run_id required" };
    if (typeof obj.superseded !== "boolean") return { error: "ci superseded required" };
    if (typeof obj.event_id !== "string" || !obj.event_id.trim()) return { error: "ci event_id required" };
    action.repo = obj.repo;
    action.head_sha = obj.head_sha;
    action.checks = uniqueSorted(obj.checks as string[]);
    action.run_id = obj.run_id;
    action.superseded = obj.superseded;
    action.event_id = obj.event_id;
  }
  return { action };
}

function ciEvidenceDenied(dag: SchedulerDag, task: SchedulerTask, action: SchedulerAction): string | null {
  if (!action.repo || !action.head_sha || !action.checks || !action.run_id || typeof action.superseded !== "boolean" || !action.event_id) {
    return "CI GREEN requires repo, head SHA, required checks, run id, and event id";
  }
  if (dag.seen_event_ids.includes(action.event_id)) return "replayed CI event does not close the task";
  if (action.superseded || action.run_id !== dag.current_run_id) return "superseded CI run does not close the task";
  if (action.repo !== dag.expected_repo || action.repo !== task.repo) return "CI repo mismatch does not close the task";
  if (action.head_sha !== dag.current_head_sha || action.head_sha !== task.head_sha) {
    return "stale CI SHA does not close the task";
  }
  const observed = new Set(action.checks);
  if (dag.required_checks.some((check) => !observed.has(check))) {
    return "incomplete required-check set does not close the task";
  }
  return null;
}

function dependenciesDone(dag: SchedulerDag, task: SchedulerTask): boolean {
  return task.dependencies.every((dependencyId) => findTask(dag, dependencyId)?.status === "DONE");
}

function runningWriteSets(dag: SchedulerDag, exceptTaskId: string): string[][] {
  return dag.tasks
    .filter((task) => task.task_id !== exceptTaskId && task.status === "RUNNING")
    .map((task) => task.write_set);
}

function workerOccupiedByRunningTask(dag: SchedulerDag): boolean {
  const currentId = dag.worker.current_task_id;
  if (!currentId) return false;
  const current = findTask(dag, currentId);
  if (!current) return true;
  return current.status === "RUNNING";
}

export function evaluateSchedulerAction(dag: SchedulerDag, action: SchedulerAction): SchedulerVerdict {
  if (dag.schema_version !== SCHEDULER_DAG_VERSION) {
    return verdict("DENY", dag, ["schema_version must be sch_v1"], false);
  }
  if (action.worker_id !== dag.worker.worker_id) {
    return verdict("DENY", dag, ["worker mismatch cannot authorize work"], false);
  }
  const task = findTask(dag, action.task_id);
  if (!task) {
    return verdict("DENY", dag, ["unknown task"], false);
  }
  if (!task.authorized) {
    return verdict("DENY", dag, ["unauthorized task cannot be scheduled"], false);
  }

  switch (action.type) {
    case "wait_ci": {
      if (task.status !== "RUNNING") {
        return verdict("DENY", dag, ["wait_ci requires RUNNING"], false);
      }
      if (dag.worker.current_task_id !== task.task_id || task.lease_owner !== dag.worker.worker_id) {
        return verdict("DENY", dag, ["wait_ci requires the current worker lease"], false);
      }
      const next = cloneDag(dag);
      const nextTask = findTask(next, task.task_id);
      if (!nextTask) return verdict("DENY", dag, ["unknown task"], false);
      nextTask.status = "WAITING_CI";
      nextTask.lease_owner = null;
      next.worker.current_task_id = null;
      return verdict(
        "CONTRACT_OK",
        next,
        ["WAITING_CI releases the worker; no DONE or merge"],
        true
      );
    }
    case "wait_approval": {
      if (task.status !== "RUNNING") {
        return verdict("DENY", dag, ["wait_approval requires RUNNING"], false);
      }
      if (dag.worker.current_task_id !== task.task_id || task.lease_owner !== dag.worker.worker_id) {
        return verdict("DENY", dag, ["wait_approval requires the current worker lease"], false);
      }
      const next = cloneDag(dag);
      const nextTask = findTask(next, task.task_id);
      if (!nextTask) return verdict("DENY", dag, ["unknown task"], false);
      nextTask.status = "WAITING_APPROVAL";
      nextTask.lease_owner = null;
      next.worker.current_task_id = null;
      return verdict(
        "CONTRACT_OK",
        next,
        ["WAITING_APPROVAL releases the worker; no DONE or merge"],
        true
      );
    }
    case "ci_passed": {
      if (task.status !== "WAITING_CI") {
        return verdict("DENY", dag, ["ci_passed requires WAITING_CI"], false);
      }
      const denied = ciEvidenceDenied(dag, task, action);
      if (denied) return verdict("DENY", dag, [denied], false);
      const next = cloneDag(dag);
      const nextTask = findTask(next, task.task_id);
      if (!nextTask) return verdict("DENY", dag, ["unknown task"], false);
      nextTask.status = "READY";
      nextTask.lease_owner = null;
      next.seen_event_ids = uniqueSorted([...next.seen_event_ids, action.event_id ?? ""]);
      return verdict(
        "CONTRACT_OK",
        next,
        ["CI event requeues the task; it does not mark DONE or merge"],
        dag.worker.current_task_id === null
      );
    }
    case "approved": {
      if (task.status !== "WAITING_APPROVAL") {
        return verdict("DENY", dag, ["approved requires WAITING_APPROVAL"], false);
      }
      const next = cloneDag(dag);
      const nextTask = findTask(next, task.task_id);
      if (!nextTask) return verdict("DENY", dag, ["unknown task"], false);
      nextTask.status = "READY";
      nextTask.lease_owner = null;
      return verdict(
        "CONTRACT_OK",
        next,
        ["approval requeues the task; it does not mark DONE or merge"],
        dag.worker.current_task_id === null || !workerOccupiedByRunningTask(dag)
      );
    }
    case "dispatch":
    case "resume": {
      if (action.type === "resume" && task.status !== "READY") {
        return verdict("DENY", dag, ["resume requires READY after requeue"], false);
      }
      if (action.type === "dispatch" && task.status !== "READY") {
        return verdict("DENY", dag, ["dispatch requires READY"], false);
      }
      if (workerOccupiedByRunningTask(dag)) {
        return verdict("BLOCKED", dag, ["worker is occupied by a RUNNING task"], false);
      }
      if (
        dag.dag_revision !== dag.approved_dag_revision ||
        dag.policy_revision !== dag.approved_policy_revision
      ) {
        return verdict("BLOCKED", dag, ["changed DAG or policy after approval requires revalidation"], false);
      }
      if (task.retry_count > task.max_retries) {
        return verdict("BLOCKED", dag, ["bounded retries exhausted; escalate"], false);
      }
      if (!dependenciesDone(dag, task)) {
        return verdict("BLOCKED", dag, ["unmet dependency blocks dispatch"], false);
      }
      if (runningWriteSets(dag, task.task_id).some((writeSet) => writeSetsConflict(task.write_set, writeSet))) {
        return verdict("DENY", dag, ["write-set conflict blocks the task"], false);
      }
      if (task.remaining_budget <= 0 || dag.aggregate_budget <= 0) {
        return verdict("BLOCKED", dag, ["exhausted aggregate budget blocks new work"], false);
      }
      const waiting = dag.tasks.filter((item) => item.status === "WAITING_CI");
      const next = cloneDag(dag);
      const nextTask = findTask(next, task.task_id);
      if (!nextTask) return verdict("DENY", dag, ["unknown task"], false);
      nextTask.status = "RUNNING";
      nextTask.lease_owner = dag.worker.worker_id;
      next.worker.current_task_id = task.task_id;
      const reasons = [
        action.type === "resume"
          ? "resume accepted as advisory; no worker starts and merge is not authorized"
          : "dispatch accepted as advisory; no worker starts and merge is not authorized",
      ];
      if (waiting.length > 0) {
        reasons.push("WAITING_CI tasks remain queued and are not marked DONE or merge");
      }
      return verdict("CONTRACT_OK", next, reasons, false);
    }
    default: {
      const exhaustive: never = action.type;
      return verdict("DENY", dag, [`unsupported action ${String(exhaustive)}`], false);
    }
  }
}
