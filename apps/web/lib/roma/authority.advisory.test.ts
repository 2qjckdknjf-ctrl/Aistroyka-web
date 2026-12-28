import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateAuthority,
  parseAuthorityGrant,
  reconcileInFlight,
  type AuthorityGrant,
  type AuthorityRequest,
} from "./authority.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/authority.r1-draft-pr.json");

function loadGrant(): AuthorityGrant {
  const parsed = parseAuthorityGrant(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.grant;
}

function matchingRequest(grant: AuthorityGrant, overrides: Partial<AuthorityRequest> = {}): AuthorityRequest {
  return {
    principal_id: grant.principal_id,
    tenant_id: grant.tenant_id,
    resource_id: grant.resource_id,
    environment: grant.environment,
    action: grant.action,
    args_digest: grant.args_digest,
    head_sha: grant.head_sha,
    policy_revision: grant.policy_revision,
    risk_class: grant.risk_class,
    task_id: grant.task_id,
    session_id: grant.session_id,
    destination_id: grant.destination_id,
    now_ms: grant.expires_at_ms - 1,
    queued: false,
    ...overrides,
  };
}

describe("ROMA-POL-001 / ROMA-RISK-002 authority contract (advisory)", () => {
  it("allows a scoped R1 grant only as an advisory match and never executes", () => {
    const grant = loadGrant();
    const verdict = evaluateAuthority(grant, matchingRequest(grant));
    expect(verdict.decision).toBe("ADVISORY_ALLOW");
    expect(verdict.execute).toBe(false);
    expect(verdict.effect_count).toBe(0);
  });

  it("denies missing owner authorization or policy allow", () => {
    const grant = loadGrant();
    expect(evaluateAuthority({ ...grant, owner_authorized: false }, matchingRequest(grant)).decision).toBe(
      "DENY"
    );
    expect(evaluateAuthority({ ...grant, policy_allow: false }, matchingRequest(grant)).decision).toBe("DENY");
  });

  it("denies when data or budget constraints are outside the grant intersection", () => {
    const grant = loadGrant();
    expect(evaluateAuthority({ ...grant, data_allow: false }, matchingRequest(grant)).reasons).toContain(
      "data and budget constraints are part of the effective grant"
    );
    expect(evaluateAuthority({ ...grant, budget_allow: false }, matchingRequest(grant)).decision).toBe("DENY");
  });

  it("denies wrong tenant, changed HEAD, changed args, stale policy, expiry and replay", () => {
    const grant = loadGrant();
    expect(evaluateAuthority(grant, matchingRequest(grant, { tenant_id: "other-tenant" })).reasons).toContain(
      "wrong tenant"
    );
    expect(
      evaluateAuthority(grant, matchingRequest(grant, { head_sha: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" }))
        .decision
    ).toBe("DENY");
    expect(evaluateAuthority(grant, matchingRequest(grant, { args_digest: "sha256:changed" })).decision).toBe(
      "DENY"
    );
    expect(evaluateAuthority(grant, matchingRequest(grant, { policy_revision: "p2" })).decision).toBe("DENY");
    expect(evaluateAuthority(grant, matchingRequest(grant, { now_ms: grant.expires_at_ms })).decision).toBe(
      "DENY"
    );
    expect(evaluateAuthority({ ...grant, used_nonce: true }, matchingRequest(grant)).decision).toBe("DENY");
  });

  it("requires reapproval when risk elevates to R3", () => {
    const grant = loadGrant();
    const verdict = evaluateAuthority(
      { ...grant, risk_class: "R3", human_approval: false },
      matchingRequest(grant, { risk_class: "R3" })
    );
    expect(verdict.decision).toBe("REAPPROVE");
    expect(verdict.execute).toBe(false);
  });

  it("denies unknown risk", () => {
    const grant = loadGrant();
    expect(
      evaluateAuthority({ ...grant, risk_class: "UNKNOWN" }, matchingRequest(grant, { risk_class: "UNKNOWN" }))
        .decision
    ).toBe("DENY");
  });

  it("keeps R5 forbidden even with human approval", () => {
    const grant = loadGrant();
    const verdict = evaluateAuthority(
      { ...grant, risk_class: "R5", human_approval: true },
      matchingRequest(grant, { risk_class: "R5" })
    );
    expect(verdict.decision).toBe("DENY");
  });

  it("does not let an old checkpoint renew a grant", () => {
    const grant = loadGrant();
    expect(
      evaluateAuthority({ ...grant, checkpoint_renews_grant: true }, matchingRequest(grant)).decision
    ).toBe("DENY");
  });

  it("lets revoke and STOP block the next admission and reconcile in-flight work", () => {
    const grant = loadGrant();
    expect(evaluateAuthority({ ...grant, revoked: true }, matchingRequest(grant)).decision).toBe("DENY");
    expect(evaluateAuthority({ ...grant, stop: true }, matchingRequest(grant, { queued: true })).decision).toBe(
      "DENY"
    );
    expect(reconcileInFlight({ ...grant, revoked: true }).execute).toBe(false);
    expect(reconcileInFlight({ ...grant, stop: true }).reasons[0]).toContain("reconciled");
  });

  it("denies changed task, session, destination or account scope", () => {
    const grant = loadGrant();
    expect(evaluateAuthority(grant, matchingRequest(grant, { task_id: "other-task" })).decision).toBe("DENY");
    expect(evaluateAuthority(grant, matchingRequest(grant, { session_id: "other-session" })).decision).toBe(
      "DENY"
    );
    expect(
      evaluateAuthority(grant, matchingRequest(grant, { destination_id: "prod:aistroyka.ai" })).decision
    ).toBe("DENY");
    expect(evaluateAuthority(grant, matchingRequest(grant, { tenant_id: "other-account" })).reasons).toContain(
      "wrong tenant"
    );
  });

  it("rejects a grant whose authorization flags are not booleans", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8")) as Record<string, unknown>;
    const parsed = parseAuthorityGrant({ ...raw, owner_authorized: "false" });
    expect("error" in parsed).toBe(true);
  });
});
