import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateSecurityAudit,
  parseSecurityAuditRequest,
  type SecurityAuditEvent,
  type SecurityAuditRequest,
} from "./security-audit.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/security_audit.complete.json");

function event(overrides: Partial<SecurityAuditEvent> & Pick<SecurityAuditEvent, "event_id" | "sequence" | "kind">): SecurityAuditEvent {
  return {
    task_id: "task-1",
    run_id: "run-1",
    principal_id: "verifier-1",
    resource: "repo",
    action: "tool.execute",
    model: "none",
    tool: "read",
    skill: "none",
    policy: "pol_v1",
    source_sha: "fbd6f5a2c7b3db6fc365c453291b23b1bd5f80a7",
    verdict: "PASS",
    occurred_at: "2026-12-28T12:00:00.000Z",
    ...overrides,
  };
}

function validRequest(overrides: Partial<SecurityAuditRequest> = {}): SecurityAuditRequest {
  return {
    schema_version: "sa_v1",
    source_sha: "fbd6f5a2c7b3db6fc365c453291b23b1bd5f80a7",
    privileged: true,
    sink_available: true,
    previous_uncertain: false,
    sampled: false,
    timeout: false,
    exception: false,
    compaction_dropped: false,
    serialization_loss: false,
    required_actions: ["tool.execute"],
    inventory: [{ boundary: "tool", producer: "runtime-adapter" }],
    events: [
      event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN" }),
      event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN" }),
      event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "PASS" }),
    ],
    ...overrides,
  };
}

describe("ROMA-AUDIT-001 mandatory security audit (advisory)", () => {
  it("accepts a complete unsampled fixture without granting execution", () => {
    const parsed = parseSecurityAuditRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
    expect("request" in parsed).toBe(true);
    if (!("request" in parsed)) throw new Error(parsed.error);
    const verdict = evaluateSecurityAudit(parsed.request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execution_allowed).toBe(false);
    expect(verdict.silent_gaps).toBe(0);
    expect(verdict.coverage).toEqual({ numerator: 1, denominator: 1, unknown: false });
    expect(verdict.advisory).toBe(true);
  });

  it("blocks a new privileged action when the required sink is unavailable", () => {
    const verdict = evaluateSecurityAudit(validRequest({ sink_available: false }));
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.execution_allowed).toBe(false);
    expect(verdict.reasons).toContain("required sink unavailable denies new privileged action");
  });

  it("blocks the next effect after an uncertain post-effect logging failure until reconcile", () => {
    const verdict = evaluateSecurityAudit(validRequest({ previous_uncertain: true }));
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.reasons).toContain("uncertain outcome blocks next effects pending reconciliation");
  });

  it("denies sampled security audit", () => {
    const verdict = evaluateSecurityAudit(validRequest({ sampled: true }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("security audit is unsampled and separate from sampled OTel");
  });

  it("treats replay of the same event_id as a no-op without double counting", () => {
    const base = validRequest();
    const verdict = evaluateSecurityAudit(
      validRequest({ events: [...base.events, { ...base.events[2], sequence: 3 }] })
    );
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.deduped).toBe(1);
    expect(verdict.coverage.numerator).toBe(1);
  });

  it("marks a missing sequence as an incomplete silent gap and never PASS", () => {
    const verdict = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN" }),
          event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "PASS" }),
        ],
      })
    );
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.silent_gaps).toBeGreaterThan(0);
    expect(verdict.coverage.unknown).toBe(true);
  });

  it("reconciles late but complete sequences and leaves an out-of-order gap incomplete", () => {
    const late = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "PASS" }),
          event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN" }),
          event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN" }),
        ],
      })
    );
    expect(late.decision).toBe("CONTRACT_OK");

    const gapped = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN" }),
          event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "PASS" }),
        ],
      })
    );
    expect(gapped.decision).toBe("INCOMPLETE");
  });

  it("never treats an unknown verdict as PASS or CONTRACT_OK", () => {
    const verdict = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN" }),
          event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN" }),
          event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "UNKNOWN" }),
        ],
      })
    );
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.recorded_verdict).toBe("UNKNOWN");
    expect(verdict.coverage.unknown).toBe(true);
  });

  it("records FAIL without converting it into execution permission", () => {
    const verdict = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN" }),
          event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN" }),
          event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "FAIL" }),
        ],
      })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.execution_allowed).toBe(false);
    expect(verdict.recorded_verdict).toBe("FAIL");
  });

  it("rejects JSON serialization loss, compaction drops, timeout and exception as incomplete", () => {
    expect(evaluateSecurityAudit(validRequest({ serialization_loss: true })).decision).toBe("INCOMPLETE");
    expect(evaluateSecurityAudit(validRequest({ compaction_dropped: true })).decision).toBe("INCOMPLETE");
    expect(evaluateSecurityAudit(validRequest({ timeout: true })).decision).toBe("INCOMPLETE");
    expect(evaluateSecurityAudit(validRequest({ exception: true })).decision).toBe("INCOMPLETE");
  });

  it("requires explicit inventory and a 100% enumerated-action denominator", () => {
    expect(evaluateSecurityAudit(validRequest({ inventory: [] })).decision).toBe("INCOMPLETE");
    const missingAction = evaluateSecurityAudit(
      validRequest({
        required_actions: ["tool.execute", "tool.write"],
      })
    );
    expect(missingAction.decision).toBe("INCOMPLETE");
    expect(missingAction.coverage).toEqual({ numerator: 1, denominator: 2, unknown: false });
  });

  it("rejects a payload that lost a required event field", () => {
    const parsed = parseSecurityAuditRequest({
      ...validRequest(),
      events: [{ event_id: "evt-1", sequence: 1, kind: "intent" }],
    });
    expect("error" in parsed).toBe(true);
  });

  it("keeps an unknown effect incomplete until a later reconcile, then accepts the recorded outcome", () => {
    const unknown = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN" }),
          event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN" }),
          event({ event_id: "evt-3", sequence: 3, kind: "unknown_effect", verdict: "UNKNOWN" }),
        ],
      })
    );
    expect(unknown.decision).toBe("INCOMPLETE");
    expect(unknown.recorded_verdict).toBe("UNKNOWN");

    const reconciled = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN" }),
          event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN" }),
          event({ event_id: "evt-3", sequence: 3, kind: "unknown_effect", verdict: "UNKNOWN" }),
          event({ event_id: "evt-4", sequence: 4, kind: "reconcile", verdict: "PASS" }),
          event({ event_id: "evt-5", sequence: 5, kind: "outcome", verdict: "PASS" }),
        ],
      })
    );
    expect(reconciled.decision).toBe("CONTRACT_OK");
    expect(reconciled.recorded_verdict).toBe("PASS");
    expect(reconciled.execution_allowed).toBe(false);
  });

  it("does not treat an earlier reconcile as closing a later unknown effect", () => {
    const verdict = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN" }),
          event({ event_id: "evt-2", sequence: 2, kind: "reconcile", verdict: "PASS" }),
          event({ event_id: "evt-3", sequence: 3, kind: "admission", verdict: "UNKNOWN" }),
          event({ event_id: "evt-4", sequence: 4, kind: "unknown_effect", verdict: "UNKNOWN" }),
          event({ event_id: "evt-5", sequence: 5, kind: "outcome", verdict: "PASS" }),
        ],
      })
    );
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.recorded_verdict).toBe("UNKNOWN");
  });

  it("rejects a short or mismatched source SHA as incomplete, never PASS", () => {
    const shortSha = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN" }),
          event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN" }),
          event({
            event_id: "evt-3",
            sequence: 3,
            kind: "outcome",
            verdict: "PASS",
            source_sha: "deadbeef",
          }),
        ],
      })
    );
    expect(shortSha.decision).toBe("INCOMPLETE");
    expect(shortSha.recorded_verdict).not.toBe("PASS");

    const mismatched = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN" }),
          event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN" }),
          event({
            event_id: "evt-3",
            sequence: 3,
            kind: "outcome",
            verdict: "PASS",
            source_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          }),
        ],
      })
    );
    expect(mismatched.decision).toBe("INCOMPLETE");
    expect(mismatched.execution_allowed).toBe(false);
  });

  it("rejects mixed task, run, principal, resource or policy identity as incomplete", () => {
    const mixed = evaluateSecurityAudit(
      validRequest({
        events: [
          event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN", task_id: "task-1" }),
          event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN", task_id: "task-2" }),
          event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "PASS", task_id: "task-3" }),
        ],
      })
    );
    expect(mixed.decision).toBe("INCOMPLETE");
    expect(mixed.recorded_verdict).toBe("UNKNOWN");
    expect(mixed.execution_allowed).toBe(false);
    expect(mixed.reasons).toContain("mixed task, run, principal, resource or policy identity is incomplete");

    expect(
      evaluateSecurityAudit(
        validRequest({
          events: [
            event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN", run_id: "run-a" }),
            event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN", run_id: "run-b" }),
            event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "PASS", run_id: "run-c" }),
          ],
        })
      ).decision
    ).toBe("INCOMPLETE");
    expect(
      evaluateSecurityAudit(
        validRequest({
          events: [
            event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN", principal_id: "worker-1" }),
            event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN", principal_id: "worker-1" }),
            event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "PASS", principal_id: "attacker" }),
          ],
        })
      ).decision
    ).toBe("INCOMPLETE");
    expect(
      evaluateSecurityAudit(
        validRequest({
          events: [
            event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN", resource: "repo-a" }),
            event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN", resource: "repo-b" }),
            event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "PASS", resource: "repo-c" }),
          ],
        })
      ).decision
    ).toBe("INCOMPLETE");
    expect(
      evaluateSecurityAudit(
        validRequest({
          events: [
            event({ event_id: "evt-1", sequence: 1, kind: "intent", verdict: "UNKNOWN", policy: "pol_v1" }),
            event({ event_id: "evt-2", sequence: 2, kind: "admission", verdict: "UNKNOWN", policy: "pol_v1" }),
            event({ event_id: "evt-3", sequence: 3, kind: "outcome", verdict: "PASS", policy: "pol_other" }),
          ],
        })
      ).decision
    ).toBe("INCOMPLETE");
  });
});
