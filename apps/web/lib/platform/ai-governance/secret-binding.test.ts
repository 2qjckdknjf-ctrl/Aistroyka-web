import { describe, expect, it } from "vitest";
import {
  evaluateSecretSubstitution,
  type OpaqueSecretReference,
  type SecretSubstitutionRequest,
} from "./secret-binding";

const NOW = 1_700_000_000_000;

function ref(overrides?: Partial<OpaqueSecretReference>): OpaqueSecretReference {
  return {
    referenceId: "ref-synth-1",
    tenantId: "tenant-a",
    projectId: "proj-1",
    principalId: "user-1",
    toolId: "provider.openai.chat",
    kitDigest: "sha256:kit-aaa",
    destination: { scheme: "https", host: "api.openai.com", pathPrefix: "/v1" },
    policyRevision: "policy.v3",
    expiresAtMs: NOW + 60_000,
    ...overrides,
  };
}

function req(
  overrides?: Partial<SecretSubstitutionRequest> & {
    reference?: OpaqueSecretReference;
  }
): SecretSubstitutionRequest {
  const reference = overrides?.reference ?? ref();
  return {
    reference,
    toolId: reference.toolId,
    kitDigest: reference.kitDigest,
    destination: { ...reference.destination },
    policyRevision: reference.policyRevision,
    canaryId: "canary-1",
    nowMs: NOW,
    ...overrides,
    reference,
  };
}

describe("evaluateSecretSubstitution (ROMA-1202-02)", () => {
  it("allows matching tool/kit/destination/policy before expiry", () => {
    const result = evaluateSecretSubstitution(req());
    expect(result.decision).toBe("allow");
    expect(result.rule_hits).toContain("secret_binding_allow");
    expect(result.reference_id).toBe("ref-synth-1");
    expect(result.canary_id).toBe("canary-1");
  });

  it("denies changed destination host", () => {
    const result = evaluateSecretSubstitution(
      req({
        destination: { scheme: "https", host: "evil.example", pathPrefix: "/v1" },
      })
    );
    expect(result.decision).toBe("deny");
    expect(result.rule_hits).toContain("destination_mismatch");
  });

  it("denies kit digest drift", () => {
    const result = evaluateSecretSubstitution(req({ kitDigest: "sha256:kit-bbb" }));
    expect(result.decision).toBe("deny");
    expect(result.rule_hits).toContain("kit_digest_mismatch");
  });

  it("denies tool mismatch", () => {
    const result = evaluateSecretSubstitution(req({ toolId: "provider.other" }));
    expect(result.decision).toBe("deny");
    expect(result.rule_hits).toContain("tool_mismatch");
  });

  it("denies expired binding", () => {
    const result = evaluateSecretSubstitution(req({ nowMs: NOW + 120_000 }));
    expect(result.decision).toBe("deny");
    expect(result.rule_hits).toContain("binding_expired");
  });

  it("denies non-https schemes (redirect/bypass)", () => {
    const reference = ref({
      destination: { scheme: "https", host: "api.openai.com", pathPrefix: "/v1" },
    });
    const result = evaluateSecretSubstitution(
      req({
        reference,
        destination: { scheme: "http", host: "api.openai.com", pathPrefix: "/v1" },
      })
    );
    expect(result.decision).toBe("deny");
    expect(result.rule_hits).toEqual(
      expect.arrayContaining([expect.stringMatching(/destination_mismatch|forbidden_scheme/)])
    );
  });

  it("denies incomplete binding", () => {
    const result = evaluateSecretSubstitution(
      req({
        reference: ref({ referenceId: "" }),
      })
    );
    expect(result.decision).toBe("deny");
    expect(result.rule_hits).toContain("binding_incomplete");
  });

  it("never returns a secret value in the decision", () => {
    const result = evaluateSecretSubstitution(req());
    expect(JSON.stringify(result)).not.toMatch(/sk-|ghp_|Bearer /i);
  });

  it("denies a destination port that does not match the approved binding", () => {
    const reference = ref({
      destination: { scheme: "https", host: "api.openai.com", port: 443, pathPrefix: "/v1" },
    });
    const result = evaluateSecretSubstitution(
      req({
        reference,
        destination: { scheme: "https", host: "api.openai.com", port: 8443, pathPrefix: "/v1" },
      })
    );
    expect(result.decision).toBe("deny");
    expect(result.rule_hits).toContain("destination_mismatch");
  });

  it("denies a path outside the approved prefix", () => {
    const result = evaluateSecretSubstitution(
      req({
        destination: { scheme: "https", host: "api.openai.com", pathPrefix: "/admin" },
      })
    );
    expect(result.decision).toBe("deny");
    expect(result.rule_hits).toContain("destination_mismatch");
  });

  it("allows a child path under the approved prefix without widening the host", () => {
    const result = evaluateSecretSubstitution(
      req({
        destination: { scheme: "https", host: "api.openai.com", pathPrefix: "/v1/chat/completions" },
      })
    );
    expect(result.decision).toBe("allow");
    expect(result.rule_hits).toContain("secret_binding_allow");
  });

  it("denies a policy revision that does not match the approved binding", () => {
    const result = evaluateSecretSubstitution(req({ policyRevision: "policy.v4" }));
    expect(result.decision).toBe("deny");
    expect(result.rule_hits).toContain("policy_revision_mismatch");
  });

  it("denies an incomplete destination host", () => {
    const result = evaluateSecretSubstitution(
      req({
        destination: { scheme: "https", host: "", pathPrefix: "/v1" },
      })
    );
    expect(result.decision).toBe("deny");
    expect(result.rule_hits).toContain("destination_mismatch");
  });
});
