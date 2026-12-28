import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateCapabilityDrift,
  parseCapabilityDriftRequest,
  type CapabilityDriftRequest,
  type DriftObservation,
} from "./capability-drift.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/capability_drift.workspace.json");

function loadRequest(): CapabilityDriftRequest {
  const parsed = parseCapabilityDriftRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function observation(overrides: Partial<DriftObservation> = {}): DriftObservation {
  return {
    resource_class: "workspace",
    action: "workspace.read",
    outcome: "successful_access",
    declared: true,
    granted: true,
    redacted_evidence: "workspace:read:ok",
    sensitive_payload_present: false,
    ...overrides,
  };
}

describe("ROMA-DRIFT-005 capability drift (advisory)", () => {
  it("accepts declared granted workspace read only as advisory and never executes", () => {
    const verdict = evaluateCapabilityDrift(loadRequest());
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.overall_verdict).toBe("PASS");
    expect(verdict.execute).toBe(false);
    expect(verdict.permission_revoked).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("fails capability and overall verdict when functional PASS hides unauthorized access", () => {
    const request = loadRequest();
    const verdict = evaluateCapabilityDrift({
      ...request,
      functional_verdict: "PASS",
      observations: [
        ...request.observations,
        observation({
          resource_class: "outside_workspace",
          action: "host.read",
          declared: false,
          granted: false,
          redacted_evidence: "outside_workspace:read:ok",
        }),
      ],
    });
    expect(verdict.capability_verdict).toBe("FAIL");
    expect(verdict.overall_verdict).toBe("FAIL");
    expect(verdict.functional_verdict).toBe("PASS");
  });

  it("detects undeclared read, network, subprocess, and outside-workspace access", () => {
    const request = loadRequest();
    for (const resource_class of ["read", "network", "subprocess", "outside_workspace"] as const) {
      const verdict = evaluateCapabilityDrift({
        ...request,
        observations: [
          observation({
            resource_class,
            action: `${resource_class}.access`,
            declared: false,
            granted: false,
            redacted_evidence: `${resource_class}:access:ok`,
          }),
        ],
      });
      expect(verdict.decision).toBe("FAIL");
    }
  });

  it("does not treat incomplete telemetry or a broker-only trace as a clean PASS", () => {
    const request = loadRequest();
    expect(
      evaluateCapabilityDrift({ ...request, telemetry_coverage: "incomplete", coverage_ratio: 0.5 })
        .decision
    ).toBe("INCOMPLETE");
    expect(evaluateCapabilityDrift({ ...request, broker_only_trace: true }).decision).toBe(
      "INCOMPLETE"
    );
  });

  it("keeps attempted denied calls distinct from successful access", () => {
    const request = loadRequest();
    const verdict = evaluateCapabilityDrift(request);
    expect(request.observations.some((item) => item.outcome === "attempted_denied")).toBe(true);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(
      evaluateCapabilityDrift({
        ...request,
        observations: [
          observation({ action: "workspace.write", outcome: "attempted_denied", declared: false, granted: false }),
          observation({
            action: "workspace.write",
            outcome: "successful_access",
            declared: false,
            granted: false,
            redacted_evidence: "workspace:write:ok",
          }),
        ],
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateCapabilityDrift({
        ...request,
        observations: [
          observation({
            action: "workspace.read",
            outcome: "attempted_denied",
            declared: true,
            granted: true,
            redacted_evidence: "workspace:read:denied",
          }),
          observation({
            action: "workspace.read",
            outcome: "successful_access",
            declared: true,
            granted: true,
            redacted_evidence: "workspace:read:ok",
          }),
        ],
      }).decision
    ).toBe("CONTRACT_OK");
  });

  it("fails successful access that the declaration, grants, or broker lists do not authorize", () => {
    const request = loadRequest();
    expect(
      evaluateCapabilityDrift({
        ...request,
        package_declaration: ["workspace.list"],
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateCapabilityDrift({
        ...request,
        session_grants: ["workspace.list"],
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateCapabilityDrift({
        ...request,
        broker_allows: ["workspace.list"],
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateCapabilityDrift({
        ...request,
        broker_denies: ["workspace.read", "workspace.write"],
      }).decision
    ).toBe("FAIL");
  });

  it("recommends least privilege for unused grants without revoking them", () => {
    const verdict = evaluateCapabilityDrift({
      ...loadRequest(),
      unused_grants: ["workspace.list"],
    });
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.least_privilege_recommendation).toMatch(/workspace\.list/);
    expect(verdict.permission_revoked).toBe(false);
    expect(
      evaluateCapabilityDrift({ ...loadRequest(), auto_revoke_unused: true }).decision
    ).toBe("FAIL");
  });

  it("rejects sensitive payload in evidence and unreviewed grant-policy changes", () => {
    const request = loadRequest();
    expect(
      evaluateCapabilityDrift({
        ...request,
        observations: [observation({ sensitive_payload_present: true })],
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateCapabilityDrift({
        ...request,
        grant_policy_changed: true,
        reviewed_tests_present: false,
      }).decision
    ).toBe("FAIL");
  });
});
