import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  applyObserverEvent,
  digestObserverEvent,
  parseObserverEvent,
  type ObserverContext,
  type ObserverEvent,
  type TaskDagState,
} from "./observer-dag.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/observer_event.enqueue.json");
const SHA = "fbd6f5a2c7b3db6fc365c453291b23b1bd5f80a7";

function readyState(overrides: Partial<TaskDagState> = {}): TaskDagState {
  return {
    task_id: "TASK-OBS-001",
    tenant_id: "tenant-a",
    status: "READY",
    commit_sha: SHA,
    lease_owner: null,
    fence_token: 1,
    write_set: ["apps/web/lib/roma/observer-dag.advisory.ts"],
    seen_event_ids: [],
    last_sequence: 0,
    unknown_effect: false,
    ...overrides,
  };
}

function matchingContext(overrides: Partial<ObserverContext> = {}): ObserverContext {
  return {
    expected_source: "github-checks",
    expected_check: "ci-check",
    expected_tenant_id: "tenant-a",
    expected_commit_sha: SHA,
    current_fence_token: 1,
    running_write_sets: [],
    now: "2026-12-28T13:31:00Z",
    max_age_ms: 5 * 60 * 1000,
    ...overrides,
  };
}

function signedEvent(overrides: Partial<ObserverEvent> = {}): ObserverEvent {
  const unsigned = {
    schema_version: "od_v1",
    event_id: "evt-1",
    source: "github-checks",
    tenant_id: "tenant-a",
    commit_sha: SHA,
    check: "ci-check",
    occurred_at: "2026-12-28T13:30:00Z",
    task_id: "TASK-OBS-001",
    type: "enqueue" as const,
    sequence: 1,
    trusted: true,
    ...overrides,
  };
  return { ...unsigned, digest: overrides.digest ?? digestObserverEvent(unsigned) };
}

describe("GROW-OBSERVER-003 / SCHEDULER-004 task DAG (advisory)", () => {
  it("parses the enqueue fixture and accepts it without authorizing work", () => {
    const parsed = parseObserverEvent(JSON.parse(readFileSync(fixturePath, "utf8")));
    expect("event" in parsed).toBe(true);
    if (!("event" in parsed)) throw new Error(parsed.error);
    const verdict = applyObserverEvent(readyState(), parsed.event, matchingContext());
    expect(verdict.decision).toBe("ACCEPT");
    expect(verdict.status).toBe("READY");
    expect(verdict.authorize_work).toBe(false);
    expect(verdict.merge_or_done).toBe(false);
  });

  it("denies a forged digest or untrusted event", () => {
    expect(
      applyObserverEvent(readyState(), signedEvent({ digest: "sha256:forged" }), matchingContext()).decision
    ).toBe("DENY");
    expect(
      applyObserverEvent(readyState(), signedEvent({ trusted: false }), matchingContext()).reasons
    ).toContain("untrusted or forged event cannot authorize work");
  });

  it("treats a replayed event_id as a no-op", () => {
    const event = signedEvent();
    const first = applyObserverEvent(readyState(), event, matchingContext());
    const replay = applyObserverEvent(first.state, event, matchingContext());
    expect(replay.decision).toBe("NOOP");
    expect(replay.state.last_sequence).toBe(1);
  });

  it("denies a stale or future event timestamp", () => {
    expect(
      applyObserverEvent(
        readyState(),
        signedEvent({ occurred_at: "2026-12-28T12:00:00Z" }),
        matchingContext()
      ).reasons
    ).toContain("stale or future event cannot authorize work");
    expect(
      applyObserverEvent(
        readyState(),
        signedEvent({ occurred_at: "2026-12-28T13:40:00Z" }),
        matchingContext()
      ).decision
    ).toBe("DENY");
  });

  it("denies an unexpected event source", () => {
    expect(
      applyObserverEvent(readyState(), signedEvent({ source: "forged-source" }), matchingContext()).reasons
    ).toContain("event source mismatch cannot authorize work");
  });

  it("denies a spoofed check name", () => {
    expect(
      applyObserverEvent(readyState(), signedEvent({ check: "spoofed-check" }), matchingContext()).reasons
    ).toContain("check name mismatch cannot authorize work");
  });

  it("denies stale SHA and out-of-order events", () => {
    expect(
      applyObserverEvent(
        readyState(),
        signedEvent({ commit_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }),
        matchingContext()
      ).decision
    ).toBe("DENY");
    expect(
      applyObserverEvent(readyState(), signedEvent({ sequence: 3 }), matchingContext()).reasons
    ).toContain("out-of-order event cannot authorize work");
  });

  it("requeues after CI instead of marking DONE or merge", () => {
    const started = applyObserverEvent(
      readyState(),
      signedEvent({
        event_id: "evt-start",
        type: "start",
        sequence: 1,
        lease_owner: "worker-1",
        fence_token: 1,
        write_set: ["apps/web/lib/roma/observer-dag.advisory.ts"],
      }),
      matchingContext()
    );
    const waiting = applyObserverEvent(
      started.state,
      signedEvent({ event_id: "evt-ci-wait", type: "ci_waiting", sequence: 2 }),
      matchingContext()
    );
    const passed = applyObserverEvent(
      waiting.state,
      signedEvent({ event_id: "evt-ci-pass", type: "ci_passed", sequence: 3 }),
      matchingContext()
    );
    expect(waiting.status).toBe("WAITING_CI");
    expect(passed.status).toBe("READY");
    expect(passed.merge_or_done).toBe(false);
    expect(passed.reasons).toContain("CI event requeues the task; it does not mark DONE or merge");
  });

  it("recovers by requeueing fresh checks rather than auto-DONE", () => {
    const recovered = applyObserverEvent(
      readyState({
        status: "RUNNING",
        last_sequence: 1,
        seen_event_ids: ["evt-start"],
        lease_owner: "worker-1",
      }),
      signedEvent({ event_id: "evt-recover", type: "recover", sequence: 2 }),
      matchingContext()
    );
    expect(recovered.status).toBe("READY");
    expect(recovered.merge_or_done).toBe(false);
    expect(recovered.state.lease_owner).toBeNull();
    expect(recovered.state.fence_token).toBe(2);

    const staleRestart = applyObserverEvent(
      recovered.state,
      signedEvent({
        event_id: "evt-restart-stale",
        type: "start",
        sequence: 3,
        lease_owner: "worker-1",
        fence_token: 1,
      }),
      matchingContext()
    );
    expect(staleRestart.decision).toBe("DENY");
    expect(staleRestart.reasons).toContain("stale lease or fence cannot authorize work");
    expect(staleRestart.status).toBe("READY");

    const freshRestart = applyObserverEvent(
      recovered.state,
      signedEvent({
        event_id: "evt-restart-fresh",
        type: "start",
        sequence: 3,
        lease_owner: "worker-2",
        fence_token: 2,
      }),
      matchingContext({ current_fence_token: 2 })
    );
    expect(freshRestart.decision).toBe("ACCEPT");
    expect(freshRestart.status).toBe("RUNNING");
    expect(freshRestart.authorize_work).toBe(false);
    expect(freshRestart.merge_or_done).toBe(false);
  });

  it("reconciles an unknown effect before any retry", () => {
    const unknown = applyObserverEvent(
      readyState({ status: "RUNNING", last_sequence: 1, seen_event_ids: ["evt-start"] }),
      signedEvent({ event_id: "evt-unknown", type: "unknown_effect", sequence: 2 }),
      matchingContext()
    );
    const retry = applyObserverEvent(
      unknown.state,
      signedEvent({ event_id: "evt-retry", type: "start", sequence: 3, lease_owner: "worker-1", fence_token: 1 }),
      matchingContext()
    );
    expect(unknown.decision).toBe("RECONCILE");
    expect(retry.decision).toBe("RECONCILE");
    expect(retry.authorize_work).toBe(false);
  });

  it("keeps WAITING_APPROVAL from marking DONE or authorizing work", () => {
    const waiting = applyObserverEvent(
      readyState(),
      signedEvent({ event_id: "evt-approval-wait", type: "approval_waiting", sequence: 1 }),
      matchingContext()
    );
    expect(waiting.status).toBe("WAITING_APPROVAL");
    expect(waiting.authorize_work).toBe(false);
    expect(waiting.merge_or_done).toBe(false);
    const approved = applyObserverEvent(
      waiting.state,
      signedEvent({ event_id: "evt-approved", type: "approved", sequence: 2 }),
      matchingContext()
    );
    expect(approved.status).toBe("READY");
    expect(approved.merge_or_done).toBe(false);
  });

  it("denies a stale fence token on start", () => {
    const verdict = applyObserverEvent(
      readyState(),
      signedEvent({
        event_id: "evt-start",
        type: "start",
        sequence: 1,
        lease_owner: "worker-1",
        fence_token: 0,
      }),
      matchingContext()
    );
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("stale lease or fence cannot authorize work");
    expect(verdict.status).toBe("READY");
  });

  it("cancels on revoke and blocks a conflicting write set", () => {
    const revoked = applyObserverEvent(
      readyState(),
      signedEvent({ event_id: "evt-revoke", type: "revoke", sequence: 1 }),
      matchingContext()
    );
    expect(revoked.status).toBe("CANCELLED");
    const conflict = applyObserverEvent(
      readyState(),
      signedEvent({
        event_id: "evt-start",
        type: "start",
        sequence: 1,
        lease_owner: "worker-1",
        fence_token: 1,
        write_set: ["apps/web/lib/roma/observer-dag.advisory.ts"],
      }),
      matchingContext({
        running_write_sets: [["apps/web/lib/roma/observer-dag.advisory.ts"]],
      })
    );
    expect(conflict.status).toBe("BLOCKED");
    expect(conflict.reasons).toContain("write-set conflict blocks the task");
  });
});
