import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateCredentialBroker,
  parseCredentialBrokerRequest,
  type CredentialBrokerRequest,
} from "./credential-broker.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/credential_broker.allowed.json");

function loadRequest(): CredentialBrokerRequest {
  const parsed = parseCredentialBrokerRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("GROW-SECRETS-008 credential broker (advisory)", () => {
  it("accepts a bound proof without injecting a credential or exposing a secret", () => {
    const request = loadRequest();
    const verdict = evaluateCredentialBroker(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.inject_credential).toBe(false);
    expect(verdict.model_visible_secret).toBe(false);
  });

  it("denies authentication without authorization", () => {
    const request = loadRequest();
    const verdict = evaluateCredentialBroker({ ...request, authorized: false });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("authentication never replaces authorization");
  });

  it("denies stale, replayed and cross-resource presence proofs", () => {
    const request = loadRequest();
    expect(evaluateCredentialBroker({ ...request, now_ms: request.proof.expires_at_ms }).decision).toBe("DENY");
    expect(
      evaluateCredentialBroker({ ...request, proof: { ...request.proof, used: true } }).reasons
    ).toContain("replayed presence proof");
    expect(
      evaluateCredentialBroker({
        ...request,
        proof: { ...request.proof, resource: "repo:other" },
      }).decision
    ).toBe("DENY");
    expect(
      evaluateCredentialBroker({
        ...request,
        proof: { ...request.proof, diff_digest: "sha256:other-diff" },
      }).decision
    ).toBe("DENY");
    expect(
      evaluateCredentialBroker({
        ...request,
        proof: { ...request.proof, budget: "budget-other" },
      }).decision
    ).toBe("DENY");
    expect(
      evaluateCredentialBroker({
        ...request,
        proof: { ...request.proof, policy: "cb_other" },
      }).decision
    ).toBe("DENY");
    expect(
      evaluateCredentialBroker({
        ...request,
        proof: { ...request.proof, principal_id: "agent-other" },
      }).decision
    ).toBe("DENY");
  });

  it("denies wrong repo, account, environment, action, redirect and revoke", () => {
    const request = loadRequest();
    expect(evaluateCredentialBroker({ ...request, repo: "other-repo" }).decision).toBe("DENY");
    expect(evaluateCredentialBroker({ ...request, account: "acct-b" }).decision).toBe("DENY");
    expect(evaluateCredentialBroker({ ...request, environment: "production" }).decision).toBe("DENY");
    expect(evaluateCredentialBroker({ ...request, action: "merge" }).decision).toBe("DENY");
    expect(evaluateCredentialBroker({ ...request, redirected: true }).decision).toBe("DENY");
    expect(evaluateCredentialBroker({ ...request, revoked: true }).decision).toBe("DENY");
  });

  it("blocks provider outage and unsupported providers without a bounded proxy", () => {
    const request = loadRequest();
    expect(evaluateCredentialBroker({ ...request, provider_outage: true }).decision).toBe("BLOCKED");
    expect(
      evaluateCredentialBroker({ ...request, provider_narrow_token: false, bounded_proxy: false }).decision
    ).toBe("DENY");
    expect(
      evaluateCredentialBroker({ ...request, provider_narrow_token: false, bounded_proxy: true }).decision
    ).toBe("CONTRACT_OK");
  });

  it("denies canary leakage on any exit and browser login without isolation", () => {
    const request = loadRequest();
    for (const exit of ["prompt", "checkpoint", "log", "artifact", "error"] as const) {
      expect(
        evaluateCredentialBroker({
          ...request,
          exits: { ...request.exits, [exit]: `leak ${request.canary}` },
        }).reasons
      ).toContain("canary or secret detected on a broker exit");
    }
    expect(
      evaluateCredentialBroker({
        ...request,
        exits: {
          ...request.exits,
          prompt: "token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signaturexx",
        },
      }).reasons
    ).toContain("canary or secret detected on a broker exit");
    expect(
      evaluateCredentialBroker({
        ...request,
        browser_login: true,
        cookie_isolated: false,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateCredentialBroker({
        ...request,
        browser_login: true,
        cookie_isolated: true,
        post_login_action_control: false,
      }).decision
    ).toBe("DENY");
  });
});
