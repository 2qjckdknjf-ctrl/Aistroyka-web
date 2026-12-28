import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SCHEDULER_DAG_VERSION,
  evaluateSchedulerAction,
  parseSchedulerAction,
  parseSchedulerDag,
  type SchedulerAction,
  type SchedulerDag,
} from "./scheduler-dag.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/scheduler_dag.waiting-ci.json");

function loadFixture(): { dag: SchedulerDag; action: SchedulerAction } {
  const raw = JSON.parse(readFileSync(fixturePath, "utf8")) as { dag: unknown; action: unknown };
  const dag = parseSchedulerDag(raw.dag);
  const action = parseSchedulerAction(raw.action);
  if ("error" in dag) throw new Error(dag.error);
  if ("error" in action) throw new Error(action.error);
  return { dag: dag.dag, action: action.action };
}

function withDag(overrides: Partial<SchedulerDag> = {}): SchedulerDag {
  return { ...loadFixture().dag, ...overrides };
}

function greenCi(overrides: Partial<SchedulerAction> = {}): SchedulerAction {
  return {
    type: "ci_passed",
    task_id: "TASK-A",
    worker_id: "worker-1",
    repo: "2qjckdknjf-ctrl/Aistroyka-web",
    head_sha: "fbd6f5a2c7b3db6fc365c453291b23b1bd5f80a7",
    checks: ["check", "gitleaks", "atomic-create"],
    run_id: "run-728",
    superseded: false,
    event_id: "evt-ci-1",
    ...overrides,
  };
}

describe("GROW-SCHEDULER-004 durable Task DAG (advisory)", () => {
  it("parses the waiting-CI fixture and releases the worker without merge authority", () => {
    const { dag, action } = loadFixture();
    expect(dag.schema_version).toBe(SCHEDULER_DAG_VERSION);
    expect(action.type).toBe("wait_ci");
    const verdict = evaluateSchedulerAction(dag, action);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.worker_released).toBe(true);
    expect(verdict.execute).toBe(false);
    expect(verdict.worker_started).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
    expect(verdict.dag.worker.current_task_id).toBeNull();
    expect(verdict.dag.tasks.find((task) => task.task_id === "TASK-A")?.status).toBe("WAITING_CI");
  });

  it("fails closed on a missing or unauthorized contract", () => {
    expect("error" in parseSchedulerDag({})).toBe(true);
    const unauthorized = withDag({
      tasks: loadFixture().dag.tasks.map((task) =>
        task.task_id === "TASK-A" ? { ...task, authorized: false } : task
      ),
    });
    const verdict = evaluateSchedulerAction(unauthorized, loadFixture().action);
    expect(verdict.decision).toBe("DENY");
    expect(verdict.merge_authorized).toBe(false);
  });

  it("dispatches an independent authorized task after WAITING_CI releases the worker", () => {
    const waiting = evaluateSchedulerAction(loadFixture().dag, loadFixture().action);
    const verdict = evaluateSchedulerAction(waiting.dag, {
      type: "dispatch",
      task_id: "TASK-B",
      worker_id: "worker-1",
    });
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.worker_started).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.dag.tasks.find((task) => task.task_id === "TASK-A")?.status).toBe("WAITING_CI");
    expect(verdict.dag.tasks.find((task) => task.task_id === "TASK-B")?.status).toBe("RUNNING");
    expect(verdict.reasons.join(" ")).toMatch(/WAITING_CI/);
  });

  it("blocks dispatch while the worker is still occupied", () => {
    const verdict = evaluateSchedulerAction(loadFixture().dag, {
      type: "dispatch",
      task_id: "TASK-B",
      worker_id: "worker-1",
    });
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.reasons.join(" ")).toMatch(/occupied/i);
  });

  it("releases the worker for WAITING_APPROVAL and does not mark DONE or merge", () => {
    const waiting = evaluateSchedulerAction(loadFixture().dag, {
      type: "wait_approval",
      task_id: "TASK-A",
      worker_id: "worker-1",
    });
    expect(waiting.decision).toBe("CONTRACT_OK");
    expect(waiting.worker_released).toBe(true);
    expect(waiting.merge_authorized).toBe(false);
    expect(waiting.dag.worker.current_task_id).toBeNull();
    expect(waiting.dag.tasks.find((task) => task.task_id === "TASK-A")?.status).toBe("WAITING_APPROVAL");

    const dispatched = evaluateSchedulerAction(waiting.dag, {
      type: "dispatch",
      task_id: "TASK-B",
      worker_id: "worker-1",
    });
    expect(dispatched.decision).toBe("CONTRACT_OK");
    expect(dispatched.worker_started).toBe(false);
    expect(dispatched.merge_authorized).toBe(false);
    expect(dispatched.dag.tasks.find((task) => task.task_id === "TASK-A")?.status).toBe(
      "WAITING_APPROVAL"
    );

    const approved = evaluateSchedulerAction(waiting.dag, {
      type: "approved",
      task_id: "TASK-A",
      worker_id: "worker-1",
    });
    expect(approved.decision).toBe("CONTRACT_OK");
    expect(approved.merge_authorized).toBe(false);
    expect(approved.dag.tasks.find((task) => task.task_id === "TASK-A")?.status).toBe("READY");
    expect(approved.reasons.join(" ")).toMatch(/does not mark DONE or merge/);
  });

  it("does not treat leftover WAITING_APPROVAL occupancy as a running worker", () => {
    const leftover = {
      ...loadFixture().dag,
      tasks: loadFixture().dag.tasks.map((task) =>
        task.task_id === "TASK-A"
          ? { ...task, status: "WAITING_APPROVAL" as const, lease_owner: null }
          : task
      ),
    };
    const verdict = evaluateSchedulerAction(leftover, {
      type: "dispatch",
      task_id: "TASK-B",
      worker_id: "worker-1",
    });
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.worker_started).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.dag.tasks.find((task) => task.task_id === "TASK-A")?.status).toBe(
      "WAITING_APPROVAL"
    );
  });

  it("denies overlapping write sets and blocks unmet dependencies", () => {
    const waiting = evaluateSchedulerAction(loadFixture().dag, loadFixture().action);
    const overlapping = {
      ...waiting.dag,
      tasks: waiting.dag.tasks.map((task) =>
        task.task_id === "TASK-A"
          ? { ...task, status: "RUNNING" as const }
          : task.task_id === "TASK-B"
            ? { ...task, write_set: ["apps/web/lib/roma/observer-dag.advisory.ts"] }
            : task
      ),
    };
    expect(
      evaluateSchedulerAction(overlapping, {
        type: "dispatch",
        task_id: "TASK-B",
        worker_id: "worker-1",
      }).decision
    ).toBe("DENY");

    const unmet = evaluateSchedulerAction(waiting.dag, {
      type: "dispatch",
      task_id: "TASK-C",
      worker_id: "worker-1",
    });
    expect(unmet.decision).toBe("BLOCKED");
    expect(unmet.reasons.join(" ")).toMatch(/dependency/i);
  });

  it("requeues after CI instead of marking DONE or merge", () => {
    const waiting = evaluateSchedulerAction(loadFixture().dag, loadFixture().action);
    const passed = evaluateSchedulerAction(waiting.dag, greenCi());
    expect(passed.decision).toBe("CONTRACT_OK");
    expect(passed.merge_authorized).toBe(false);
    expect(passed.dag.tasks.find((task) => task.task_id === "TASK-A")?.status).toBe("READY");
    expect(passed.reasons.join(" ")).toMatch(/does not mark DONE or merge/);
  });

  it("does not close a task on stale SHA, incomplete checks, superseded run, or replay", () => {
    const waiting = evaluateSchedulerAction(loadFixture().dag, loadFixture().action);
    expect(
      evaluateSchedulerAction(waiting.dag, greenCi({ head_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }))
        .reasons
    ).toContain("stale CI SHA does not close the task");
    expect(evaluateSchedulerAction(waiting.dag, greenCi({ checks: ["check"] })).reasons).toContain(
      "incomplete required-check set does not close the task"
    );
    expect(evaluateSchedulerAction(waiting.dag, greenCi({ superseded: true })).reasons).toContain(
      "superseded CI run does not close the task"
    );
    expect(
      evaluateSchedulerAction({ ...waiting.dag, seen_event_ids: ["evt-ci-1"] }, greenCi()).reasons
    ).toContain("replayed CI event does not close the task");
    const first = evaluateSchedulerAction(waiting.dag, greenCi());
    expect(first.dag.tasks.find((task) => task.task_id === "TASK-A")?.status).toBe("READY");
    expect(
      evaluateSchedulerAction(waiting.dag, greenCi({ repo: "other/repo" })).dag.tasks.find(
        (task) => task.task_id === "TASK-A"
      )?.status
    ).toBe("WAITING_CI");
  });

  it("blocks dispatch after DAG or policy revision change and after retries are exhausted", () => {
    const waiting = evaluateSchedulerAction(loadFixture().dag, loadFixture().action);
    expect(
      evaluateSchedulerAction(
        { ...waiting.dag, dag_revision: "dag-r2" },
        { type: "dispatch", task_id: "TASK-B", worker_id: "worker-1" }
      ).reasons
    ).toContain("changed DAG or policy after approval requires revalidation");
    const exhausted = {
      ...waiting.dag,
      tasks: waiting.dag.tasks.map((task) =>
        task.task_id === "TASK-B" ? { ...task, retry_count: 3, max_retries: 2 } : task
      ),
    };
    expect(
      evaluateSchedulerAction(exhausted, {
        type: "dispatch",
        task_id: "TASK-B",
        worker_id: "worker-1",
      }).reasons
    ).toContain("bounded retries exhausted; escalate");
  });

  it("blocks exhausted aggregate budget and keeps execute false", () => {
    const waiting = evaluateSchedulerAction(loadFixture().dag, loadFixture().action);
    const exhausted = { ...waiting.dag, aggregate_budget: 0 };
    const verdict = evaluateSchedulerAction(exhausted, {
      type: "dispatch",
      task_id: "TASK-B",
      worker_id: "worker-1",
    });
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
  });
});
