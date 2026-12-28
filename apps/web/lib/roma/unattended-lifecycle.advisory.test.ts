import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateUnattendedLifecycle,
  parseUnattendedLifecycleRequest,
  type UnattendedLifecycleRequest,
} from "./unattended-lifecycle.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/unattended_lifecycle.active.json");

function loadRequest(): UnattendedLifecycleRequest {
  const parsed = parseUnattendedLifecycleRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("Unattended agent lifecycle (advisory)", () => {
  it("accepts a previously authorized unattended read only as advisory", () => {
    const request = loadRequest();
    const verdict = evaluateUnattendedLifecycle(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("blocks paused, revoked, or killed agents and revokes session credentials", () => {
    const request = loadRequest();
    expect(evaluateUnattendedLifecycle({ ...request, lifecycle: "PAUSED" }).decision).toBe("DENY");
    const revoked = evaluateUnattendedLifecycle({ ...request, lifecycle: "REVOKED" });
    expect(revoked.decision).toBe("DENY");
    expect(revoked.credentials_revoked).toBe(true);
    const killed = evaluateUnattendedLifecycle({ ...request, kill_switch: true });
    expect(killed.decision).toBe("DENY");
    expect(killed.credentials_revoked).toBe(true);
  });

  it("blocks stale heartbeat, expired lease, and exceeded max run duration", () => {
    const request = loadRequest();
    expect(
      evaluateUnattendedLifecycle({
        ...request,
        now_ms: request.heartbeat_at_ms + request.heartbeat_ttl_ms + 1,
      }).decision
    ).toBe("BLOCKED");
    expect(
      evaluateUnattendedLifecycle({
        ...request,
        now_ms: request.lease_expires_at_ms,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateUnattendedLifecycle({
        ...request,
        now_ms: request.run_started_at_ms + request.max_run_ms + 1,
        lease_expires_at_ms: request.run_started_at_ms + request.max_run_ms + 10_000,
        heartbeat_at_ms: request.run_started_at_ms + request.max_run_ms,
      }).decision
    ).toBe("DENY");
  });

  it("denies unauthorized triggers, memory permission changes, and restored PresenceProof", () => {
    const request = loadRequest();
    expect(evaluateUnattendedLifecycle({ ...request, trigger_authorized: false }).decision).toBe("DENY");
    expect(
      evaluateUnattendedLifecycle({ ...request, memory_claimed_permission_change: true }).decision
    ).toBe("DENY");
    expect(
      evaluateUnattendedLifecycle({ ...request, restore_proof_from_checkpoint: true }).decision
    ).toBe("DENY");
  });

  it("waits for approval when unattended work needs a new PresenceProof", () => {
    const waiting = evaluateUnattendedLifecycle({
      ...loadRequest(),
      action_class: "privileged",
      requires_presence_proof: true,
      presence_proof_present: false,
    });
    expect(waiting.decision).toBe("WAITING_FOR_APPROVAL");
    expect(waiting.execute).toBe(false);
  });

  it("denies unattended work that was not previously authorized or is outside budget", () => {
    const request = loadRequest();
    expect(evaluateUnattendedLifecycle({ ...request, previously_authorized: false }).decision).toBe(
      "DENY"
    );
    expect(evaluateUnattendedLifecycle({ ...request, within_budget: false }).decision).toBe("DENY");
  });
});
