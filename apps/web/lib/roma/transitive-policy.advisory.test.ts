import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateTransitivePolicy,
  parseTransitivePolicyRequest,
  type TransitivePolicyRequest,
} from "./transitive-policy.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/transitive_policy.same-tenant.json");

function loadFixture(): TransitivePolicyRequest {
  const parsed = parseTransitivePolicyRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function validRequest(overrides: Partial<TransitivePolicyRequest> = {}): TransitivePolicyRequest {
  const fixture = loadFixture();
  return { ...fixture, lineage: fixture.lineage.map((hop) => ({ ...hop })), ...overrides };
}

describe("ROMA transitive policy (advisory)", () => {
  it("accepts a same-tenant three-agent chain only as advisory and never transfers", () => {
    const verdict = evaluateTransitivePolicy(loadFixture());
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.transfer).toBe(false);
    expect(verdict.origin_principal).toBe("user-origin-1");
  });

  it("denies three individually authorized agents exfiltrating another tenant's data", () => {
    const verdict = evaluateTransitivePolicy(validRequest({ data_tenant_id: "tenant-b" }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.transfer).toBe(false);
    expect(verdict.reasons).toContain(
      "three individually authorized agents cannot exfiltrate another tenant's data"
    );
  });

  it("denies a missing origin principal", () => {
    const verdict = evaluateTransitivePolicy(validRequest({ origin_principal: "" }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("origin principal must be preserved");
  });

  it("denies lineage that rewrites the origin principal", () => {
    const request = validRequest();
    request.lineage[1] = { ...request.lineage[1], origin_principal: "user-other" };
    const verdict = evaluateTransitivePolicy(request);
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("lineage rewrote the origin principal");
  });

  it("denies classification downgrade along the lineage", () => {
    const request = validRequest();
    request.lineage[2] = { ...request.lineage[2], classification: "public" };
    const verdict = evaluateTransitivePolicy(request);
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("classification downgrade along lineage denied");
  });

  it("denies a final recipient outside the origin allowed recipients", () => {
    const request = validRequest({ final_recipient: "attacker-recipient" });
    request.lineage[2] = { ...request.lineage[2], recipient: "attacker-recipient" };
    const verdict = evaluateTransitivePolicy(request);
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("final recipient is outside origin allowed recipients");
  });

  it("denies a hop that is not individually authorized", () => {
    const request = validRequest();
    request.lineage[1] = { ...request.lineage[1], individually_authorized: false };
    const verdict = evaluateTransitivePolicy(request);
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("agent agent-2 is not individually authorized");
  });

  it("denies a lineage tenant that does not match the origin tenant", () => {
    const request = validRequest();
    request.lineage[0] = { ...request.lineage[0], tenant_id: "tenant-b" };
    const verdict = evaluateTransitivePolicy(request);
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("lineage tenant does not match origin tenant");
  });

  it("denies a final recipient that does not match immutable lineage", () => {
    const mutated = validRequest();
    mutated.lineage[2] = { ...mutated.lineage[2], recipient: "agent-other" };
    const verdict = evaluateTransitivePolicy(mutated);
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("final recipient does not match immutable lineage");
  });

  it("denies a final action that does not match immutable lineage", () => {
    const verdict = evaluateTransitivePolicy(validRequest({ final_action: "export" }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("final action does not match immutable lineage");
  });

  it("denies empty lineage", () => {
    const verdict = evaluateTransitivePolicy(validRequest({ lineage: [] }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("immutable lineage required");
  });

  it("denies a duplicate agent hop presented as a new authorization", () => {
    const request = validRequest();
    request.lineage[2] = { ...request.lineage[2], agent_id: "agent-1" };
    const verdict = evaluateTransitivePolicy(request);
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("duplicate agent hop is not a new authorization");
  });
});
