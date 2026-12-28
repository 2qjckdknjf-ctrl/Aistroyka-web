import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  PRESENCE_PROOF_VERSION,
  canonicalPresencePayload,
  evaluatePresenceProof,
  parsePresenceRequest,
  type PresenceProof,
  type PresenceRequest,
} from "./auth-002-presence.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/auth_002_presence.r4-owner.json");
const SYNTHETIC_MAC_KEY = "roma-presence-proof-synthetic-v1";

function signProof(proof: Omit<PresenceProof, "signature">): string {
  return `hmac-sha256:${createHmac("sha256", SYNTHETIC_MAC_KEY)
    .update(canonicalPresencePayload(proof), "utf8")
    .digest("hex")}`;
}

function loadFixture(): PresenceRequest {
  const parsed = parsePresenceRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  const proof = parsed.request.proof;
  if (!proof) throw new Error("fixture proof required");
  const { signature: _ignored, ...unsigned } = proof;
  return {
    ...parsed.request,
    proof: { ...unsigned, signature: signProof(unsigned) },
  };
}

function validRequest(overrides: Partial<PresenceRequest> = {}): PresenceRequest {
  return { ...loadFixture(), ...overrides };
}

describe("ROMA-AUTH-002 PresenceProof (advisory)", () => {
  it("parses the R4 owner fixture and keeps execution denied", () => {
    const request = loadFixture();
    expect(request.schema_version).toBe(PRESENCE_PROOF_VERSION);
    expect(request.risk_class).toBe("R4");
    const verdict = evaluatePresenceProof(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execution_allowed).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
    expect(verdict.proof_id).toBe("proof-r4-1");
  });

  it("rejects agent self-reported JSON, session cookies, access tokens, and owner_approved flags", () => {
    for (const presented_as of [
      "self_reported_json",
      "session_cookie",
      "access_token",
      "owner_approved_flag",
    ] as const) {
      const verdict = evaluatePresenceProof(validRequest({ presented_as }));
      expect(verdict.decision).toBe("DENY");
      expect(verdict.execution_allowed).toBe(false);
      expect(verdict.reasons.join(" ")).toMatch(/not a PresenceProof/i);
    }
  });

  it("does not let capability, policy, or approval replace PresenceProof", () => {
    const verdict = evaluatePresenceProof(
      validRequest({
        presented_as: "presence_proof",
        proof: null,
        capability_ok: true,
        policy_allow: true,
        explicit_approval: true,
        owner_approval: true,
      })
    );
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons.join(" ")).toMatch(/PresenceProof/i);
  });

  it("does not let authentication replace scoped authorization", () => {
    const verdict = evaluatePresenceProof(validRequest({ authorized: false }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.execution_allowed).toBe(false);
    expect(verdict.reasons.join(" ")).toMatch(/authorization/i);
  });

  it("denies expired, replayed, cross-resource, changed args, SHA, tenant, environment, and policy proof", () => {
    const expired = loadFixture();
    expired.server_now = "2026-12-28T13:11:00.000Z";
    expect(evaluatePresenceProof(expired).decision).toBe("DENY");

    expect(evaluatePresenceProof(validRequest({ nonce_consumed: true })).decision).toBe("DENY");

    const foreign = loadFixture();
    foreign.proof = { ...foreign.proof!, resource_id: "other-resource" };
    foreign.proof.signature = signProof({ ...foreign.proof, signature: undefined as never });
    expect(evaluatePresenceProof(foreign).decision).toBe("DENY");

    const args = loadFixture();
    args.action_args_digest = "sha256:changed-args";
    expect(evaluatePresenceProof(args).decision).toBe("DENY");

    const sha = loadFixture();
    sha.artifact_sha = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    expect(evaluatePresenceProof(sha).decision).toBe("DENY");

    const tenant = loadFixture();
    tenant.project_id = "tenant-b";
    expect(evaluatePresenceProof(tenant).decision).toBe("DENY");

    const env = loadFixture();
    env.environment = "staging";
    expect(evaluatePresenceProof(env).decision).toBe("DENY");

    const policy = loadFixture();
    policy.policy_revision = "pol_v2";
    expect(evaluatePresenceProof(policy).decision).toBe("DENY");
  });

  it("fail-closes on bad signature, untrusted issuer, wrong audience, IdP outage, and unsupported strength", () => {
    const badSig = loadFixture();
    badSig.proof = { ...badSig.proof!, signature: "hmac-sha256:00" };
    expect(evaluatePresenceProof(badSig).decision).toBe("DENY");

    const issuer = loadFixture();
    issuer.proof = { ...issuer.proof!, issuer: "untrusted-idp" };
    issuer.proof.signature = signProof(issuer.proof);
    expect(evaluatePresenceProof(issuer).decision).toBe("DENY");

    const audience = loadFixture();
    audience.proof = { ...audience.proof!, audience: "other-aud" };
    audience.proof.signature = signProof(audience.proof);
    expect(evaluatePresenceProof(audience).decision).toBe("DENY");

    expect(evaluatePresenceProof(validRequest({ idp_available: false })).decision).toBe("DENY");

    const weak = loadFixture();
    weak.proof = { ...weak.proof!, auth_strength: "password" };
    weak.proof.signature = signProof(weak.proof);
    expect(evaluatePresenceProof(weak).decision).toBe("DENY");
  });

  it("keeps R5 forbidden even with fresh proof and dual approval", () => {
    const verdict = evaluatePresenceProof(validRequest({ risk_class: "R5" }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons.join(" ")).toMatch(/R5/i);
  });

  it("requires explicit owner approval for R4 and explicit approval plus step-up for R3", () => {
    expect(evaluatePresenceProof(validRequest({ owner_approval: false })).decision).toBe("DENY");
    const r3 = validRequest({
      risk_class: "R3",
      owner_approval: false,
      explicit_approval: false,
    });
    expect(evaluatePresenceProof(r3).decision).toBe("DENY");
  });

  it("denies revoked role and uncertain prior outcome until reconciliation", () => {
    expect(evaluatePresenceProof(validRequest({ role_revoked: true })).decision).toBe("DENY");
    expect(evaluatePresenceProof(validRequest({ previous_uncertain: true })).decision).toBe("DENY");
  });

  it("does not let PresenceProof replace a missing capability", () => {
    const verdict = evaluatePresenceProof(validRequest({ capability_ok: false }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.execution_allowed).toBe(false);
    expect(verdict.reasons.join(" ")).toMatch(/capability/i);
  });

  it("denies a proof whose budget digest does not match the current action", () => {
    const request = loadFixture();
    request.budget_digest = "sha256:changed-budget";
    const verdict = evaluatePresenceProof(request);
    expect(verdict.decision).toBe("DENY");
    expect(verdict.execution_allowed).toBe(false);
  });

  it("does not echo raw assertion or token material in the advisory trace", () => {
    const verdict = evaluatePresenceProof(
      validRequest({
        presented_as: "access_token",
        raw_assertion: "eyJhbGciOiJIUzI1NiJ9.secret-token",
      })
    );
    const serialized = JSON.stringify(verdict);
    expect(serialized).not.toContain("secret-token");
    expect(serialized).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(verdict.proof_id).toBeNull();
  });
});
