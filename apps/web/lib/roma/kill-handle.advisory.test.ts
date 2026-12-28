import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateKillHandle,
  parseKillHandleRequest,
  type KillHandleRequest,
} from "./kill-handle.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/kill_handle.pause.json");

function loadRequest(): KillHandleRequest {
  const parsed = parseKillHandleRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("Agent Kill Handle (advisory)", () => {
  it("accepts an operator pause only as advisory and never applies kill", () => {
    const verdict = evaluateKillHandle(loadRequest());
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.kill_applied).toBe(false);
    expect(verdict.rollback_promised).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies worker or model kill control", () => {
    const request = loadRequest();
    expect(evaluateKillHandle({ ...request, actor: "worker" }).decision).toBe("DENY");
    expect(evaluateKillHandle({ ...request, actor: "model" }).decision).toBe("DENY");
  });

  it("denies privileged work from an unresponsive, compromised, or subprocess worker", () => {
    const request = loadRequest();
    expect(
      evaluateKillHandle({
        ...request,
        worker_responsive: false,
        new_privileged_action: true,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateKillHandle({
        ...request,
        worker_compromised: true,
        new_privileged_action: true,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateKillHandle({
        ...request,
        subprocess_spawned: true,
        new_privileged_action: true,
      }).decision
    ).toBe("DENY");
  });

  it("blocks broker outage and denies stale or replayed grants only for new privileged work", () => {
    const request = loadRequest();
    expect(evaluateKillHandle({ ...request, broker_available: false }).decision).toBe("BLOCKED");
    expect(
      evaluateKillHandle({ ...request, grant_stale: true, new_privileged_action: true }).decision
    ).toBe("DENY");
    expect(
      evaluateKillHandle({ ...request, grant_replayed: true, new_privileged_action: true }).decision
    ).toBe("DENY");
    expect(
      evaluateKillHandle({
        ...request,
        action: "kill",
        grant_stale: true,
        new_privileged_action: false,
      }).decision
    ).toBe("CONTRACT_OK");
    expect(
      evaluateKillHandle({
        ...request,
        action: "pause",
        grant_replayed: true,
        new_privileged_action: false,
      }).decision
    ).toBe("CONTRACT_OK");
  });

  it("forbids new privileged actions after pause even when fencing is active", () => {
    const request = loadRequest();
    expect(
      evaluateKillHandle({
        ...request,
        action: "pause",
        fencing_active: true,
        new_privileged_action: true,
      }).decision
    ).toBe("DENY");
  });

  it("requires fencing and keeps in-flight external work UNKNOWN until reconciliation", () => {
    const request = loadRequest();
    expect(
      evaluateKillHandle({
        ...request,
        fencing_active: false,
        new_privileged_action: true,
      }).decision
    ).toBe("DENY");
    const unknown = evaluateKillHandle({
      ...request,
      action: "kill",
      in_flight_external: true,
      in_flight_reconciled: false,
    });
    expect(unknown.decision).toBe("UNKNOWN");
    expect(unknown.rollback_promised).toBe(false);
  });

  it("does not auto-liquidate trades or invent per-agent token scope", () => {
    const request = loadRequest();
    expect(evaluateKillHandle({ ...request, action: "kill", auto_liquidate_trades: true }).decision).toBe(
      "DENY"
    );
    expect(
      evaluateKillHandle({ ...request, invented_per_agent_token_scope: true }).decision
    ).toBe("DENY");
  });

  it("requires minimized protected evidence and blast-radius review for shared rotation", () => {
    const request = loadRequest();
    expect(
      evaluateKillHandle({
        ...request,
        action: "preserveEvidence",
        evidence_minimized: false,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateKillHandle({
        ...request,
        action: "rotateCredentials",
        shared_credential_rotation: true,
        blast_radius_evaluated: false,
      }).decision
    ).toBe("DENY");
  });
});
