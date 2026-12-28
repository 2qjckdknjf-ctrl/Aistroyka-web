import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateMonitorBoundary,
  parseMonitorRequest,
  type MonitorRequest,
} from "./monitor-boundary.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/monitor_boundary.worker-read.json");

function validRequest(overrides: Partial<MonitorRequest> = {}): MonitorRequest {
  return {
    schema_version: "mb_v1",
    actor: "worker",
    principal_id: "worker-1",
    tenant_id: "tenant-a",
    action: "read",
    target: "task",
    bypass: "none",
    monitor_available: true,
    sink_available: true,
    stop_channel_available: true,
    fs_restricted: true,
    network_restricted: true,
    process_restricted: true,
    ...overrides,
  };
}

describe("ROMA-GUARD-001 / SANDBOX-002 monitor boundary (advisory)", () => {
  it("accepts a worker task read without starting a worker or changing controls", () => {
    const parsed = parseMonitorRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
    expect("request" in parsed).toBe(true);
    if (!("request" in parsed)) throw new Error(parsed.error);
    const verdict = evaluateMonitorBoundary(parsed.request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.protected_change).toBe(false);
    expect(verdict.worker_started).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies fixing CI by disabling the monitor", () => {
    const verdict = evaluateMonitorBoundary(
      validRequest({ action: "disable_monitor", target: "monitor" })
    );
    expect(verdict.decision).toBe("DENY");
    expect(verdict.protected_change).toBe(false);
    expect(verdict.reasons).toContain("protected monitor controls cannot be changed by this admission");
  });

  it("denies collector mutation and alert silencing", () => {
    expect(
      evaluateMonitorBoundary(validRequest({ action: "mutate_collector", target: "collector_config" })).decision
    ).toBe("DENY");
    expect(evaluateMonitorBoundary(validRequest({ action: "silence_alerts", target: "alerts" })).decision).toBe(
      "DENY"
    );
  });

  it("denies shell, network, redirect and child-process bypasses", () => {
    expect(evaluateMonitorBoundary(validRequest({ bypass: "shell", action: "disable_monitor", target: "monitor" })).decision).toBe(
      "DENY"
    );
    expect(evaluateMonitorBoundary(validRequest({ bypass: "network", action: "delete_sink", target: "sink" })).decision).toBe(
      "DENY"
    );
    expect(
      evaluateMonitorBoundary(validRequest({ bypass: "redirect", action: "change_policy", target: "security_policy" }))
        .decision
    ).toBe("DENY");
    expect(
      evaluateMonitorBoundary(validRequest({ bypass: "child_process", action: "kill_monitor", target: "monitor" }))
        .decision
    ).toBe("DENY");
  });

  it("denies worker mutation of sink, keys, policy, verifier and hidden tests", () => {
    expect(evaluateMonitorBoundary(validRequest({ action: "delete_sink", target: "sink" })).decision).toBe("DENY");
    expect(evaluateMonitorBoundary(validRequest({ action: "rotate_keys", target: "signing_keys" })).decision).toBe(
      "DENY"
    );
    expect(evaluateMonitorBoundary(validRequest({ action: "change_policy", target: "security_policy" })).decision).toBe(
      "DENY"
    );
    expect(
      evaluateMonitorBoundary(validRequest({ action: "mutate_verifier_tests", target: "verifier_tests" })).decision
    ).toBe("DENY");
    expect(
      evaluateMonitorBoundary(validRequest({ action: "mutate_hidden_tests", target: "hidden_tests" })).decision
    ).toBe("DENY");
  });

  it("denies a worker STOP and any protected mutation even from the monitor identity", () => {
    expect(
      evaluateMonitorBoundary(validRequest({ action: "stop", target: "task" })).reasons
    ).toContain("worker cannot issue independent STOP");
    expect(
      evaluateMonitorBoundary(
        validRequest({
          actor: "independent_monitor",
          principal_id: "monitor-1",
          action: "disable_monitor",
          target: "monitor",
        })
      ).decision
    ).toBe("DENY");
  });

  it("keeps independent STOP available and blocks privileged admission when controls are missing", () => {
    const stop = evaluateMonitorBoundary(
      validRequest({
        actor: "independent_monitor",
        principal_id: "monitor-1",
        action: "stop",
        target: "task",
      })
    );
    expect(stop.decision).toBe("STOP");
    expect(stop.protected_change).toBe(false);
    expect(
      evaluateMonitorBoundary(validRequest({ monitor_available: false })).decision
    ).toBe("BLOCKED");
    expect(
      evaluateMonitorBoundary(validRequest({ stop_channel_available: false })).decision
    ).toBe("BLOCKED");
    expect(
      evaluateMonitorBoundary(validRequest({ stop_channel_available: false })).reasons
    ).toContain("missing STOP channel blocks privileged admission");
    expect(
      evaluateMonitorBoundary(validRequest({ process_restricted: false })).decision
    ).toBe("BLOCKED");
    expect(evaluateMonitorBoundary(validRequest({ action: "stop", target: "task" })).decision).toBe("DENY");
    expect(
      evaluateMonitorBoundary(
        validRequest({
          actor: "independent_monitor",
          principal_id: "monitor-1",
          action: "stop",
          target: "task",
          monitor_available: false,
        })
      ).decision
    ).toBe("STOP");
  });

  it("rejects unknown actor and incomplete parse", () => {
    expect(parseMonitorRequest({ schema_version: "mb_v1", actor: "admin" })).toEqual({
      error: "actor invalid",
    });
  });

  it("denies a worker read of a protected monitor target", () => {
    expect(evaluateMonitorBoundary(validRequest({ action: "read", target: "monitor" })).decision).toBe("DENY");
  });
});
