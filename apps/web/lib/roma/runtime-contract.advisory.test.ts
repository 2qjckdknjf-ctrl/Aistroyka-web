import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateRuntimeAdmission,
  parseRuntimeTask,
  recordDryRun,
  type OperationRecord,
  type RuntimeTask,
} from "./runtime-contract.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const dryRunFixture = join(repoRoot, "docs/roma/fixtures/runtime_contract.dry-run.json");

function validTask(overrides: Partial<RuntimeTask> = {}): RuntimeTask {
  return {
    schema_version: "rtc_v1",
    task_id: "TASK-EXEC-001",
    run_id: "RUN-1",
    operation: "start",
    operation_key: "op-start-1",
    dry_run: true,
    host: { expected: "isolated-local", actual: "isolated-local" },
    isolation_class: "isolated",
    supported_controls: { fs: true, network: true, process: true, secret: true },
    required_controls: ["fs", "network", "process", "secret"],
    budget: { timeout_ms: 30_000, ttl_ms: 60_000, remaining_budget: 10 },
    elapsed_ms: 100,
    ttl_elapsed_ms: 100,
    commit_sha: "cc40ccee6cda6a86473992b09845737790c5ada8",
    policy_digest: "sha256:roma-exec-001-policy",
    ...overrides,
  };
}

describe("ROMA-EXEC-001 runtime contract (advisory)", () => {
  it("parses a versioned task and accepts a dry-run without starting a worker", () => {
    const parsed = parseRuntimeTask(JSON.parse(readFileSync(dryRunFixture, "utf8")));
    expect("task" in parsed).toBe(true);
    if (!("task" in parsed)) throw new Error(parsed.error);
    const verdict = evaluateRuntimeAdmission(parsed.task, []);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.effect_count).toBe(0);
  });

  it("denies unsupported network control", () => {
    const verdict = evaluateRuntimeAdmission(
      validTask({
        supported_controls: { fs: true, network: false, process: true, secret: true },
      }),
      []
    );
    expect(verdict.decision).toBe("DENY");
    expect(verdict.error).toBe("UNSUPPORTED_CONTROL");
  });

  it("denies a wrong host and a weaker isolation fallback", () => {
    expect(
      evaluateRuntimeAdmission(validTask({ host: { expected: "isolated-local", actual: "other-host" } }), [])
        .error
    ).toBe("WRONG_HOST");
    expect(evaluateRuntimeAdmission(validTask({ requested_fallback: "weaker" }), []).error).toBe(
      "WEAKER_FALLBACK"
    );
  });

  it("denies timeout, expired TTL and exhausted budget", () => {
    expect(evaluateRuntimeAdmission(validTask({ elapsed_ms: 30_001 }), []).error).toBe("TIMEOUT");
    expect(evaluateRuntimeAdmission(validTask({ ttl_elapsed_ms: 60_001 }), []).error).toBe("TTL_EXPIRED");
    expect(
      evaluateRuntimeAdmission(
        validTask({ budget: { timeout_ms: 30_000, ttl_ms: 60_000, remaining_budget: 0 } }),
        []
      ).error
    ).toBe("BUDGET_EXCEEDED");
  });

  it("does not duplicate an effect on retry or resume of the same operation key", () => {
    const task = validTask({
      operation: "resume",
      operation_key: "op-resume-1",
      checkpoint: {
        commit_sha: "cc40ccee6cda6a86473992b09845737790c5ada8",
        policy_digest: "sha256:roma-exec-001-policy",
        remaining_budget: 10,
      },
    });
    const ledger = recordDryRun([], task);
    const retry = evaluateRuntimeAdmission(task, ledger);
    expect(retry.duplicate).toBe(true);
    expect(retry.execute).toBe(false);
    expect(retry.effect_count).toBe(0);
    expect(recordDryRun(ledger, task)).toEqual(ledger);
  });

  it("reconciles an unknown outcome instead of retrying", () => {
    const ledger: OperationRecord[] = [
      { operation_key: "op-start-1", outcome: "unknown", effect_applied: true },
    ];
    const verdict = evaluateRuntimeAdmission(validTask(), ledger);
    expect(verdict.decision).toBe("RECONCILE");
    expect(verdict.error).toBe("UNKNOWN_OUTCOME");
    expect(verdict.execute).toBe(false);
  });

  it("denies unsupported fs, process and secret controls", () => {
    expect(
      evaluateRuntimeAdmission(
        validTask({ supported_controls: { fs: false, network: true, process: true, secret: true } }),
        []
      ).error
    ).toBe("UNSUPPORTED_CONTROL");
    expect(
      evaluateRuntimeAdmission(
        validTask({ supported_controls: { fs: true, network: true, process: false, secret: true } }),
        []
      ).error
    ).toBe("UNSUPPORTED_CONTROL");
    expect(
      evaluateRuntimeAdmission(
        validTask({ supported_controls: { fs: true, network: true, process: true, secret: false } }),
        []
      ).error
    ).toBe("UNSUPPORTED_CONTROL");
  });

  it("denies a non-dry-run start so this R1 slice cannot execute", () => {
    const verdict = evaluateRuntimeAdmission(validTask({ dry_run: false }), []);
    expect(verdict.decision).toBe("DENY");
    expect(verdict.dry_run).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.effect_count).toBe(0);
  });

  it("denies resume without a checkpoint or with a stale SHA or policy digest", () => {
    expect(evaluateRuntimeAdmission(validTask({ operation: "resume" }), []).error).toBe(
      "STALE_CHECKPOINT"
    );
    expect(
      evaluateRuntimeAdmission(
        validTask({
          operation: "resume",
          checkpoint: {
            commit_sha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
            policy_digest: "sha256:roma-exec-001-policy",
            remaining_budget: 10,
          },
        }),
        []
      ).error
    ).toBe("STALE_CHECKPOINT");
    expect(
      evaluateRuntimeAdmission(
        validTask({
          operation: "resume",
          checkpoint: {
            commit_sha: "cc40ccee6cda6a86473992b09845737790c5ada8",
            policy_digest: "sha256:other-policy",
            remaining_budget: 10,
          },
        }),
        []
      ).error
    ).toBe("STALE_CHECKPOINT");
  });

  it("does not duplicate an effect on retry of the same create operation key", () => {
    const task = validTask({ operation: "create", operation_key: "op-create-1" });
    const ledger = recordDryRun([], task);
    const retry = evaluateRuntimeAdmission(task, ledger);
    expect(retry.duplicate).toBe(true);
    expect(retry.execute).toBe(false);
    expect(retry.effect_count).toBe(0);
  });
});
