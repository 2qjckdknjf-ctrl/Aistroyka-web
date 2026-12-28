export const PARALLEL_WRITE_SET_VERSION = "par_v1";

export type ParallelTaskState = "READY" | "RUNNING" | "FAILED" | "CANCELLED" | "DONE";

export type ParallelTask = {
  task_id: string;
  identity_id: string;
  session_id: string;
  workspace_id: string;
  package_digest: string;
  policy_digest: string;
  budget_id: string;
  write_set: string[];
  depends_on: string[];
  state: ParallelTaskState;
  claimed_done: boolean;
};

export type ParallelPlan = {
  schema_version: "par_v1";
  plan_id: string;
  integration_checked: boolean;
  tasks: ParallelTask[];
};

export type ParallelAdmission = {
  decision: "DENY" | "CONTRACT_OK";
  workers_started: false;
  merge_authorized: false;
  reasons: string[];
  advisory: true;
};

const STATES = new Set<ParallelTaskState>(["READY", "RUNNING", "FAILED", "CANCELLED", "DONE"]);

function deny(reasons: string[]): ParallelAdmission {
  return {
    decision: "DENY",
    workers_started: false,
    merge_authorized: false,
    reasons,
    advisory: true,
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    return null;
  }
  return value.map((item) => item.trim());
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function workerBindingComplete(task: ParallelTask): boolean {
  return Boolean(
    asString(task.task_id) &&
      asString(task.identity_id) &&
      asString(task.session_id) &&
      asString(task.workspace_id) &&
      asString(task.package_digest) &&
      asString(task.policy_digest) &&
      asString(task.budget_id)
  );
}

function overlappingWriteSets(tasks: ParallelTask[]): boolean {
  const seen = new Map<string, number>();
  for (const [index, task] of tasks.entries()) {
    for (const path of task.write_set) {
      const previous = seen.get(path);
      if (previous !== undefined && previous !== index) return true;
      seen.set(path, index);
    }
  }
  return false;
}

function duplicateField(tasks: ParallelTask[], field: keyof Pick<ParallelTask, "identity_id" | "session_id" | "workspace_id" | "budget_id">): boolean {
  const seen = new Set<string>();
  for (const task of tasks) {
    const value = task[field];
    if (seen.has(value)) return true;
    seen.add(value);
  }
  return false;
}

function illegalDoneClaim(task: ParallelTask): string | null {
  switch (task.state) {
    case "CANCELLED":
      return task.claimed_done ? "cancelled work cannot be marked DONE" : null;
    case "FAILED":
      return task.claimed_done ? "partial failure cannot be marked DONE" : null;
    case "READY":
    case "RUNNING":
      return task.claimed_done ? "incomplete work cannot be marked DONE" : null;
    case "DONE":
      return task.claimed_done ? null : "DONE state requires an explicit completion claim";
    default: {
      const exhaustive: never = task.state;
      return exhaustive;
    }
  }
}

export function parseParallelPlan(raw: unknown): { plan: ParallelPlan } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "plan must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== PARALLEL_WRITE_SET_VERSION) {
    return { error: "schema_version must be par_v1" };
  }
  if (!asString(obj.plan_id)) return { error: "plan_id required" };
  if (typeof obj.integration_checked !== "boolean") {
    return { error: "integration_checked must be boolean" };
  }
  if (!Array.isArray(obj.tasks) || obj.tasks.length < 1) return { error: "tasks required" };
  const tasks: ParallelTask[] = [];
  for (const task of obj.tasks) {
    if (!task || typeof task !== "object" || Array.isArray(task)) return { error: "task invalid" };
    const row = task as Record<string, unknown>;
    const writeSet = asStringArray(row.write_set);
    const dependsOn = asStringArray(row.depends_on);
    if (!writeSet || !dependsOn) {
      return { error: "write_set and depends_on required" };
    }
    if (typeof row.state !== "string" || !STATES.has(row.state as ParallelTaskState)) {
      return { error: "task.state invalid" };
    }
    if (typeof row.claimed_done !== "boolean") return { error: "claimed_done must be boolean" };
    tasks.push({
      task_id: asString(row.task_id),
      identity_id: asString(row.identity_id),
      session_id: asString(row.session_id),
      workspace_id: asString(row.workspace_id),
      package_digest: asString(row.package_digest),
      policy_digest: asString(row.policy_digest),
      budget_id: asString(row.budget_id),
      write_set: writeSet,
      depends_on: dependsOn,
      state: row.state as ParallelTaskState,
      claimed_done: row.claimed_done,
    });
  }
  return {
    plan: {
      schema_version: PARALLEL_WRITE_SET_VERSION,
      plan_id: asString(obj.plan_id),
      integration_checked: obj.integration_checked,
      tasks,
    },
  };
}

export function evaluateParallelPlan(plan: ParallelPlan): ParallelAdmission {
  const reasons: string[] = [];

  if (plan.schema_version !== PARALLEL_WRITE_SET_VERSION) {
    reasons.push("unknown parallel contract version");
  }
  if (plan.tasks.length < 2) {
    reasons.push("parallel admission requires at least two isolated tasks");
  }
  for (const task of plan.tasks) {
    if (!workerBindingComplete(task) || task.write_set.length < 1) {
      reasons.push("each worker needs its own identity, session, workspace, package, policy, and budget");
    }
    if (task.depends_on.length > 0) {
      reasons.push("dependent tasks cannot run in parallel");
    }
    const doneReason = illegalDoneClaim(task);
    if (doneReason) reasons.push(doneReason);
  }
  if (overlappingWriteSets(plan.tasks)) {
    reasons.push("overlapping write sets block parallel admission");
  }
  if (
    duplicateField(plan.tasks, "workspace_id") ||
    duplicateField(plan.tasks, "identity_id") ||
    duplicateField(plan.tasks, "session_id") ||
    duplicateField(plan.tasks, "budget_id")
  ) {
    reasons.push("workers must use isolated workspaces");
  }
  if (!plan.integration_checked) {
    reasons.push("integration run must verify the combined result");
  }

  if (reasons.length > 0) {
    return deny(unique(["advisory parallel verdict cannot start workers or authorize merge", ...reasons]));
  }

  return {
    decision: "CONTRACT_OK",
    workers_started: false,
    merge_authorized: false,
    reasons: ["advisory write-set isolation matched; parallel execution remains disabled"],
    advisory: true,
  };
}
