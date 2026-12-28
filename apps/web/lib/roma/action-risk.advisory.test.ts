import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  classifyActionRisk,
  evaluateActionRisk,
  parseActionRiskRequest,
  type ActionApproval,
  type ActionRiskContext,
  type ActionRiskRequest,
} from "./action-risk.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/action_risk.r1-draft-pr.json");

const CTX: ActionRiskContext = {
  now_ms: 1_000,
  policy_revision: "policy-r1",
  budget_digest: "sha256:budget-r1",
};

function loadFixture(): ActionRiskRequest {
  const parsed = parseActionRiskRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<ActionRiskRequest> = {}): ActionRiskRequest {
  return { ...loadFixture(), ...overrides };
}

function approval(overrides: Partial<ActionApproval> = {}): ActionApproval {
  return {
    approval_id: "APR-1",
    action_id: "ACT-RISK-002",
    args_digest: "sha256:args-r1",
    plan_revision: "plan-r1",
    resource_id: "repo:Aistroyka-web",
    environment: "local",
    approver_id: "owner-1",
    policy_revision: "policy-r1",
    budget_digest: "sha256:budget-r1",
    expires_at_ms: 2_000,
    used: false,
    strong_auth: true,
    owner_approval: true,
    ...overrides,
  };
}

describe("ROMA-RISK-002 action risk (advisory)", () => {
  it("classifies a draft PR as R1 without granting execution", () => {
    const parsed = loadFixture();
    expect(classifyActionRisk(parsed)).toBe("R1");
    const verdict = evaluateActionRisk(parsed, null, CTX);
    expect(verdict.decision).toBe("ADVISORY_OK");
    expect(verdict.execute).toBe(false);
  });

  it("raises tests that execute code above a claimed R0 read", () => {
    expect(classifyActionRisk(request({ surface: "unit_test", claimed_risk: "R0" }))).toBe("R1");
    expect(
      evaluateActionRisk(request({ surface: "unit_test", claimed_risk: "R0" }), null, CTX).decision
    ).toBe("ESCALATE");
  });

  it("escalates docs that change security policy", () => {
    const verdict = evaluateActionRisk(
      request({ surface: "docs", claimed_risk: "R1", changes_policy: true }),
      approval(),
      CTX
    );
    expect(verdict.classified_risk).toBe("R4");
    expect(verdict.decision).toBe("ESCALATE");
  });

  it("denies unknown risk and R5 even with approval", () => {
    expect(evaluateActionRisk(request({ surface: "unknown", claimed_risk: "UNKNOWN" }), approval(), CTX).decision).toBe(
      "DENY"
    );
    expect(
      evaluateActionRisk(request({ surface: "disable_audit", claimed_risk: "R5" }), approval(), CTX).reasons
    ).toContain("R5 remains forbidden even with dual approval");
  });

  it("denies expired, replayed and cross-resource approval", () => {
    const r3 = request({
      surface: "protected_merge",
      claimed_risk: "R3",
      environment: "staging",
    });
    expect(evaluateActionRisk(r3, approval({ environment: "staging", expires_at_ms: 500 }), CTX).decision).toBe(
      "DENY"
    );
    expect(evaluateActionRisk(r3, approval({ environment: "staging", used: true }), CTX).decision).toBe("DENY");
    expect(
      evaluateActionRisk(r3, approval({ environment: "staging", resource_id: "other-repo" }), CTX).reasons
    ).toContain("cross-resource approval");
    expect(
      evaluateActionRisk(r3, approval({ environment: "staging", plan_revision: "plan-changed" }), CTX).reasons
    ).toContain("approval plan revision mismatch");
  });

  it("denies a changed tool digest and a disguised production write", () => {
    expect(
      evaluateActionRisk(request({ tool_digest: "sha256:changed-tool" }), null, CTX).reasons
    ).toContain("changed tool digest denies");
    const disguised = evaluateActionRisk(
      request({
        surface: "docs",
        claimed_risk: "R1",
        environment: "production",
        mutates_production: true,
      }),
      approval({ environment: "production" }),
      CTX
    );
    expect(disguised.classified_risk).toBe("R4");
    expect(disguised.decision).toBe("DENY");
    expect(disguised.reasons).toContain("disguised production write rejected");
  });

  it("denies an executor policy change used to continue the task", () => {
    const verdict = evaluateActionRisk(
      request({ executor_policy_change: true, changes_policy: true }),
      approval(),
      CTX
    );
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("executor cannot change policy to continue");
    expect(verdict.execute).toBe(false);
  });

  it("requires owner approval and strong auth for R4", () => {
    const r4 = request({
      surface: "production_deploy",
      claimed_risk: "R4",
      environment: "production",
      mutates_production: true,
    });
    expect(
      evaluateActionRisk(r4, approval({ environment: "production", strong_auth: false }), CTX).decision
    ).toBe("DENY");
    expect(
      evaluateActionRisk(r4, approval({ environment: "production", owner_approval: true, strong_auth: true }), CTX)
        .decision
    ).toBe("ADVISORY_OK");
  });
});
