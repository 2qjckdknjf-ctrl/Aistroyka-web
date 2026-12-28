import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  AGENT_IDENTITY_VERSION,
  evaluateAgentIdentity,
  parseAgentIdentityRequest,
  type AgentIdentityRequest,
} from "./agent-identity.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/agent_identity.staging.json");

function loadFixture(): AgentIdentityRequest {
  const parsed = parseAgentIdentityRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function validRequest(overrides: Partial<AgentIdentityRequest> = {}): AgentIdentityRequest {
  const base = loadFixture();
  return { ...base, ...overrides, identity: { ...base.identity, ...(overrides.identity ?? {}) } };
}

describe("GROW-IDENTITY-001 agent identity (advisory)", () => {
  it("accepts a bound staging identity only as advisory and never executes", () => {
    const request = loadFixture();
    expect(request.schema_version).toBe(AGENT_IDENTITY_VERSION);
    expect(request.identity.agent_id).toBe("agent-roma-verifier-1");
    const verdict = evaluateAgentIdentity(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("keeps stable identity separate from run, session, and workload credential", () => {
    expect(
      evaluateAgentIdentity(validRequest({ claimed_identity_id: "run-20261228-1" })).decision
    ).toBe("DENY");
    expect(
      evaluateAgentIdentity(validRequest({ claimed_identity_id: "session-20261228-1" })).decision
    ).toBe("DENY");
    expect(
      evaluateAgentIdentity(validRequest({ claimed_identity_id: "cred-staging-lease-1" })).decision
    ).toBe("DENY");
    const collapsed = evaluateAgentIdentity(
      validRequest({
        identity: { ...loadFixture().identity, agent_id: "run-20261228-1" },
        requested_agent_id: "run-20261228-1",
        claimed_identity_id: "run-20261228-1",
      })
    );
    expect(collapsed.decision).toBe("DENY");
    expect(collapsed.reasons.join(" ")).toMatch(/run|session|credential/i);
  });

  it("denies owner-as-agent and identity presented as human PresenceProof", () => {
    const ownerAsAgent = evaluateAgentIdentity(validRequest({ owner_acting_as_agent: true }));
    expect(ownerAsAgent.decision).toBe("DENY");
    expect(ownerAsAgent.reasons.join(" ")).toMatch(/owner/i);

    const sameIds = evaluateAgentIdentity(
      validRequest({
        identity: { ...loadFixture().identity, accountable_owner: "agent-roma-verifier-1" },
      })
    );
    expect(sameIds.decision).toBe("DENY");

    const proof = evaluateAgentIdentity(validRequest({ presented_as_presence_proof: true }));
    expect(proof.decision).toBe("DENY");
    expect(proof.reasons.join(" ")).toMatch(/PresenceProof/i);
    expect(proof.execute).toBe(false);
  });

  it("blocks revoked or paused identity from new admission", () => {
    expect(
      evaluateAgentIdentity(
        validRequest({ identity: { ...loadFixture().identity, lifecycle: "REVOKED" } })
      ).reasons
    ).toContain("revoked identity blocks access");
    expect(
      evaluateAgentIdentity(
        validRequest({ identity: { ...loadFixture().identity, lifecycle: "PAUSED" } })
      ).decision
    ).toBe("DENY");
  });

  it("denies cross-tenant memory, workspace, or project scope", () => {
    expect(
      evaluateAgentIdentity(validRequest({ requested_memory_namespace: "mem:tenant-b:project-a" }))
        .decision
    ).toBe("DENY");
    expect(
      evaluateAgentIdentity(validRequest({ requested_workspace: "ws:tenant-b:project-a" })).decision
    ).toBe("DENY");
    expect(evaluateAgentIdentity(validRequest({ requested_tenant_id: "tenant-b" })).decision).toBe(
      "DENY"
    );
    expect(evaluateAgentIdentity(validRequest({ requested_project_id: "project-b" })).decision).toBe(
      "DENY"
    );
  });

  it("denies capability or autonomy scope escalation", () => {
    const capability = evaluateAgentIdentity(
      validRequest({ requested_capability_refs: ["cap:repo-read", "cap:prod-write"] })
    );
    expect(capability.decision).toBe("DENY");
    expect(capability.reasons.join(" ")).toMatch(/capability|scope/i);

    const autonomy = evaluateAgentIdentity(validRequest({ requested_autonomy_level: "privileged" }));
    expect(autonomy.decision).toBe("DENY");
    expect(autonomy.reasons.join(" ")).toMatch(/autonomy|scope/i);
    expect(autonomy.merge_authorized).toBe(false);
  });

  it("denies stale policy version or environment mismatch", () => {
    expect(
      evaluateAgentIdentity(validRequest({ requested_policy_version: "policy-old" })).decision
    ).toBe("DENY");
    expect(
      evaluateAgentIdentity(validRequest({ requested_environment: "production" })).decision
    ).toBe("DENY");
  });
});
