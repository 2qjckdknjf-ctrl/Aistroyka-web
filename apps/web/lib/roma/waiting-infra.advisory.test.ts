import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  WAITING_INFRA_VERSION,
  evaluateWaitingInfra,
  parseWaitingInfraRequest,
  type WaitingInfraRequest,
} from "./waiting-infra.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/waiting_infra.correlated.json");
const SHA = "fbd6f5a2c7b3db6fc365c453291b23b1bd5f80a7";

function loadFixture(): WaitingInfraRequest {
  const parsed = parseWaitingInfraRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<WaitingInfraRequest> = {}): WaitingInfraRequest {
  return { ...loadFixture(), ...overrides };
}

describe("GROW-OBSERVER-003 / GROW-SCHEDULER-004 WAITING_INFRASTRUCTURE (advisory)", () => {
  it("parks a confirmed correlated incident in WAITING_INFRASTRUCTURE without PASS or merge", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(WAITING_INFRA_VERSION);
    expect(parsed.head_sha).toBe(SHA);
    const verdict = evaluateWaitingInfra(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.next_status).toBe("WAITING_INFRASTRUCTURE");
    expect(verdict.pass).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.worker_started).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("keeps an unproven status-page claim as UNKNOWN", () => {
    const verdict = evaluateWaitingInfra(
      request({
        incident_confirmed: false,
        incident_correlated: false,
        status_page_claim: true,
      })
    );
    expect(verdict.decision).toBe("UNKNOWN");
    expect(verdict.next_status).toBe("UNKNOWN");
    expect(verdict.pass).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
  });

  it("does not excuse an actual failing test with a provider status page", () => {
    const verdict = evaluateWaitingInfra(
      request({
        test_failed: true,
        status_page_claim: true,
        incident_confirmed: true,
        incident_correlated: true,
      })
    );
    expect(verdict.next_status).toBe("FAILED");
    expect(verdict.pass).toBe(false);
    expect(verdict.reasons.join(" ")).toMatch(/failing test is not excused/);
  });

  it("requeues required checks after provider recovery and never grants PASS or merge", () => {
    const verdict = evaluateWaitingInfra(
      request({
        current_status: "WAITING_INFRASTRUCTURE",
        provider_recovered: true,
        incident_confirmed: false,
        incident_correlated: false,
      })
    );
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.next_status).toBe("WAITING_CI");
    expect(verdict.requeued_checks).toEqual(["check"]);
    expect(verdict.pass).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.execute).toBe(false);
  });

  it("denies an unauthenticated source or SHA, digest, or check mismatch", () => {
    expect(evaluateWaitingInfra(request({ source_authenticated: false })).decision).toBe("DENY");
    expect(evaluateWaitingInfra(request({ head_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" })).decision).toBe(
      "DENY"
    );
    expect(
      evaluateWaitingInfra(request({ event_digest: "sha256:waiting-infra-tampered" })).decision
    ).toBe("DENY");
    expect(evaluateWaitingInfra(request({ check_name: "other-check" })).decision).toBe("DENY");
  });

  it("does not park or rewrite BLOCKED or WAITING_APPROVAL from an infrastructure incident", () => {
    for (const current_status of ["BLOCKED", "WAITING_APPROVAL"] as const) {
      const parked = evaluateWaitingInfra(request({ current_status }));
      expect(parked.next_status).toBe(current_status);
      expect(parked.decision).toBe("UNKNOWN");
      expect(parked.pass).toBe(false);

      const unproven = evaluateWaitingInfra(
        request({
          current_status,
          incident_confirmed: false,
          incident_correlated: false,
          status_page_claim: true,
        })
      );
      expect(unproven.next_status).toBe(current_status);
      expect(unproven.decision).toBe("UNKNOWN");
    }
  });

  it("keeps WAITING_CI after a repeated or late provider recovery observation", () => {
    const verdict = evaluateWaitingInfra(
      request({
        current_status: "WAITING_CI",
        provider_recovered: true,
        incident_confirmed: false,
        incident_correlated: false,
      })
    );
    expect(verdict.decision).toBe("UNKNOWN");
    expect(verdict.next_status).toBe("WAITING_CI");
    expect(verdict.pass).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
  });
});
