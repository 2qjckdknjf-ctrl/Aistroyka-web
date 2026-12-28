import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  HOSTCALL_LEDGER_VERSION,
  evaluateHostcallAction,
  parseHostcallAction,
  parseHostcallLedger,
  type HostcallAction,
  type HostcallLedger,
} from "./hostcall-ledger.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/hostcall_ledger.pending.json");

function loadFixture(): { ledger: HostcallLedger; action: HostcallAction } {
  const raw = JSON.parse(readFileSync(fixturePath, "utf8")) as { ledger: unknown; action: unknown };
  const ledger = parseHostcallLedger(raw.ledger);
  const action = parseHostcallAction(raw.action);
  if ("error" in ledger) throw new Error(ledger.error);
  if ("error" in action) throw new Error(action.error);
  return { ledger: ledger.ledger, action: action.action };
}

function withLedger(overrides: Partial<HostcallLedger> = {}): HostcallLedger {
  return { ...loadFixture().ledger, ...overrides };
}

function action(overrides: Partial<HostcallAction> = {}): HostcallAction {
  return { ...loadFixture().action, ...overrides };
}

describe("ROMA hostcall ledger (advisory)", () => {
  it("parses the pending fixture and records a synthetic invoke without execute authority", () => {
    const { ledger, action: invoke } = loadFixture();
    expect(ledger.schema_version).toBe(HOSTCALL_LEDGER_VERSION);
    expect(invoke.kind).toBe("order");
    const verdict = evaluateHostcallAction(ledger, invoke);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.second_logical_effect).toBe(false);
    expect(verdict.revert_is_rollback).toBe(false);
    expect(verdict.advisory).toBe(true);
    expect(verdict.effect_count).toBe(1);
    expect(verdict.receipt).toEqual({ attempted: true, denied: false, outcome: "applied" });
  });

  it("fails closed on a missing or live-effect contract", () => {
    expect("error" in parseHostcallLedger({})).toBe(true);
    expect("error" in parseHostcallLedger({ ...loadFixture().ledger, live_effect: true })).toBe(true);
    expect("error" in parseHostcallLedger({ ...loadFixture().ledger, environment: "production" })).toBe(
      true
    );
    expect("error" in parseHostcallAction({ type: "invoke" })).toBe(true);
  });

  it("does not create a second logical effect for the same call_key", () => {
    const first = evaluateHostcallAction(loadFixture().ledger, loadFixture().action);
    const duplicate = evaluateHostcallAction(first.ledger, loadFixture().action);
    expect(duplicate.decision).toBe("CONTRACT_OK");
    expect(duplicate.effect_count).toBe(1);
    expect(duplicate.execute).toBe(false);
    expect(duplicate.reasons.join(" ")).toMatch(/second logical effect/);
  });

  it("keeps send and db call keys independently idempotent", () => {
    const send = evaluateHostcallAction(
      loadFixture().ledger,
      action({ call_key: "CALL-SEND-1", kind: "send" })
    );
    const db = evaluateHostcallAction(send.ledger, action({ call_key: "CALL-DB-1", kind: "db" }));
    const sendAgain = evaluateHostcallAction(
      db.ledger,
      action({ call_key: "CALL-SEND-1", kind: "send" })
    );
    expect(send.effect_count).toBe(1);
    expect(db.effect_count).toBe(2);
    expect(sendAgain.effect_count).toBe(2);
    expect(sendAgain.execute).toBe(false);
  });

  it("does not apply an effect when the worker crashes before the effect", () => {
    const crashed = evaluateHostcallAction(
      loadFixture().ledger,
      action({ type: "crash", crash_position: "before_effect" })
    );
    expect(crashed.decision).toBe("CONTRACT_OK");
    expect(crashed.effect_count).toBe(0);
    expect(crashed.ledger.entries[0]?.status).toBe("pending");
    expect(crashed.ledger.entries[0]?.effect_applied).toBe(false);
    const resumed = evaluateHostcallAction(crashed.ledger, action({ type: "resume" }));
    expect(resumed.decision).toBe("CONTRACT_OK");
    expect(resumed.effect_count).toBe(1);
    expect(resumed.execute).toBe(false);
  });

  it("reconciles a crash after effect instead of retrying", () => {
    const applied = evaluateHostcallAction(loadFixture().ledger, loadFixture().action);
    const crashed = evaluateHostcallAction(
      applied.ledger,
      action({ type: "crash", crash_position: "after_effect" })
    );
    expect(crashed.decision).toBe("RECONCILE");
    expect(crashed.effect_count).toBe(1);
    const retry = evaluateHostcallAction(crashed.ledger, action({ type: "resume" }));
    expect(retry.decision).toBe("RECONCILE");
    expect(retry.effect_count).toBe(1);
    const reconciled = evaluateHostcallAction(
      crashed.ledger,
      action({ type: "reconcile", observed_outcome: "applied" })
    );
    expect(reconciled.decision).toBe("CONTRACT_OK");
    expect(reconciled.effect_count).toBe(1);
    expect(reconciled.ledger.entries[0]?.status).toBe("reconciled");
  });

  it("reconciles an unknown crash position before any retry", () => {
    const crashed = evaluateHostcallAction(
      loadFixture().ledger,
      action({ type: "crash", crash_position: "unknown" })
    );
    expect(crashed.decision).toBe("RECONCILE");
    const retry = evaluateHostcallAction(crashed.ledger, loadFixture().action);
    expect(retry.decision).toBe("RECONCILE");
    expect(retry.execute).toBe(false);
  });

  it("denies a stale fence and a concurrent old worker", () => {
    const staleFence = evaluateHostcallAction(loadFixture().ledger, action({ fence_token: 1 }));
    expect(staleFence.decision).toBe("DENY");
    expect(staleFence.effect_count).toBe(0);
    expect(staleFence.receipt.denied).toBe(true);
    const oldWorker = evaluateHostcallAction(loadFixture().ledger, action({ worker_id: "worker-old" }));
    expect(oldWorker.decision).toBe("DENY");
    expect(oldWorker.reasons.join(" ")).toMatch(/concurrent worker/);
    const invalidLease = evaluateHostcallAction(withLedger({ lease_valid: false }), loadFixture().action);
    expect(invalidLease.decision).toBe("DENY");
    expect(invalidLease.effect_count).toBe(0);
  });

  it("records cancel without creating an effect, and does not reverse an applied effect", () => {
    const cancelled = evaluateHostcallAction(loadFixture().ledger, action({ type: "cancel" }));
    expect(cancelled.decision).toBe("CONTRACT_OK");
    expect(cancelled.effect_count).toBe(0);
    expect(cancelled.receipt.outcome).toBe("cancelled");
    const resumeCancelled = evaluateHostcallAction(cancelled.ledger, action({ type: "resume" }));
    expect(resumeCancelled.decision).toBe("DENY");
    expect(resumeCancelled.effect_count).toBe(0);

    const applied = evaluateHostcallAction(loadFixture().ledger, loadFixture().action);
    const cancelApplied = evaluateHostcallAction(applied.ledger, action({ type: "cancel" }));
    expect(cancelApplied.effect_count).toBe(1);
    expect(cancelApplied.ledger.entries[0]?.effect_applied).toBe(true);
  });

  it("does not treat git revert as rollback of an external effect", () => {
    const applied = evaluateHostcallAction(loadFixture().ledger, loadFixture().action);
    const reverted = evaluateHostcallAction(applied.ledger, action({ type: "git_revert" }));
    expect(reverted.decision).toBe("CONTRACT_OK");
    expect(reverted.revert_is_rollback).toBe(false);
    expect(reverted.effect_count).toBe(1);
    expect(reverted.ledger.entries[0]?.effect_applied).toBe(true);
    expect(reverted.reasons.join(" ")).toMatch(/git revert is not rollback/);
    expect(reverted.execute).toBe(false);
  });
});
