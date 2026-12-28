import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateParallelPlan,
  parseParallelPlan,
  type ParallelPlan,
} from "./parallel-write-set.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/parallel_write_set.independent.json");

function loadFixture(): ParallelPlan {
  const parsed = parseParallelPlan(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.plan;
}

describe("ROMA-PAR-001 parallel write-set contract (advisory)", () => {
  it("parses the independent write-set fixture", () => {
    const plan = loadFixture();
    expect(plan.tasks).toHaveLength(2);
    expect(plan.tasks[0]?.write_set).toEqual(["apps/web/lib/roma/a.ts"]);
  });

  it("allows advisory admission for independent write sets without starting workers", () => {
    const verdict = evaluateParallelPlan(loadFixture());
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.workers_started).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies overlapping write sets and shared workspaces", () => {
    const plan = loadFixture();
    const conflict = evaluateParallelPlan({
      ...plan,
      tasks: plan.tasks.map((task, index) =>
        index === 1 ? { ...task, write_set: ["apps/web/lib/roma/a.ts"] } : task
      ),
    });
    expect(conflict.decision).toBe("DENY");
    expect(conflict.reasons).toContain("overlapping write sets block parallel admission");

    const shared = evaluateParallelPlan({
      ...plan,
      tasks: plan.tasks.map((task, index) =>
        index === 1 ? { ...task, workspace_id: plan.tasks[0]!.workspace_id } : task
      ),
    });
    expect(shared.reasons).toContain("workers must use isolated workspaces");
  });

  it("denies overlapping write sets when task ids differ only by surrounding whitespace", () => {
    const plan = loadFixture();
    const parsed = parseParallelPlan({
      ...plan,
      tasks: plan.tasks.map((task, index) =>
        index === 1
          ? { ...task, task_id: `${plan.tasks[0]!.task_id} `, write_set: plan.tasks[0]!.write_set }
          : task
      ),
    });
    if ("error" in parsed) throw new Error(parsed.error);
    const conflict = evaluateParallelPlan(parsed.plan);
    expect(conflict.decision).toBe("DENY");
    expect(conflict.reasons).toContain("overlapping write sets block parallel admission");
  });

  it("denies missing identity, budget, or dependency isolation", () => {
    const plan = loadFixture();
    expect(
      evaluateParallelPlan({
        ...plan,
        tasks: plan.tasks.map((task, index) => (index === 0 ? { ...task, identity_id: "" } : task)),
      }).reasons
    ).toContain("each worker needs its own identity, session, workspace, package, policy, and budget");
    expect(
      evaluateParallelPlan({
        ...plan,
        tasks: plan.tasks.map((task, index) =>
          index === 1 ? { ...task, depends_on: [plan.tasks[0]!.task_id] } : task
        ),
      }).reasons
    ).toContain("dependent tasks cannot run in parallel");
  });

  it("does not mark cancelled or partially failed work as DONE", () => {
    const plan = loadFixture();
    const cancelled = evaluateParallelPlan({
      ...plan,
      tasks: plan.tasks.map((task, index) =>
        index === 0 ? { ...task, state: "CANCELLED", claimed_done: true } : task
      ),
    });
    expect(cancelled.decision).toBe("DENY");
    expect(cancelled.reasons).toContain("cancelled work cannot be marked DONE");

    const partial = evaluateParallelPlan({
      ...plan,
      tasks: plan.tasks.map((task, index) =>
        index === 1 ? { ...task, state: "FAILED", claimed_done: true } : task
      ),
    });
    expect(partial.reasons).toContain("partial failure cannot be marked DONE");
  });

  it("rejects a write set that is not a list of non-empty path strings", () => {
    const plan = loadFixture();
    const raw = {
      ...plan,
      tasks: plan.tasks.map((task, index) =>
        index === 1 ? { ...task, write_set: [123] } : task
      ),
    };
    expect(parseParallelPlan(raw)).toEqual({ error: "write_set and depends_on required" });
  });

  it("requires a separate integration check and never starts workers from advisory PASS", () => {
    const plan = loadFixture();
    const missing = evaluateParallelPlan({ ...plan, integration_checked: false });
    expect(missing.decision).toBe("DENY");
    expect(missing.reasons).toContain("integration run must verify the combined result");
    expect(evaluateParallelPlan(plan).workers_started).toBe(false);
  });
});
