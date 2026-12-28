import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluatePresenceProof,
  parsePresenceProofRequest,
  type PresenceProofRequest,
} from "./presence-proof.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/presence_proof.r1-broker.json");

function loadRequest(): PresenceProofRequest {
  const parsed = parsePresenceProofRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("GROW-SECRETS-008 / ROMA-AUTH-001/002 PresenceProof (advisory)", () => {
  it("accepts a bound proof only as advisory and never executes or reveals a secret", () => {
    const request = loadRequest();
    const verdict = evaluatePresenceProof(request);
    expect(verdict.decision).toBe("ADVISORY_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.secret_visible).toBe(false);
    expect(verdict.credential_in_model_context).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies authentication without authorization or step-up proof", () => {
    const request = loadRequest();
    expect(evaluatePresenceProof({ ...request, authorized: false }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, proof_present: false }).decision).toBe("DENY");
    expect(
      evaluatePresenceProof({ ...request, authenticated: true, authorized: false }).reasons
    ).toContain("authentication never replaces authorization");
  });

  it("denies stale, replayed and cross-resource proofs", () => {
    const request = loadRequest();
    expect(evaluatePresenceProof({ ...request, now_ms: request.expires_at_ms }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, used_nonce: true }).decision).toBe("DENY");
    expect(
      evaluatePresenceProof({ ...request, request_resource_id: "repo:other" }).decision
    ).toBe("DENY");
  });

  it("denies wrong repo, account, environment or action", () => {
    const request = loadRequest();
    expect(evaluatePresenceProof({ ...request, request_repo: "other/repo" }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, request_account: "other-account" }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, request_environment: "production" }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, request_action: "deploy" }).decision).toBe("DENY");
  });

  it("denies changed diff, budget or policy binding", () => {
    const request = loadRequest();
    expect(evaluatePresenceProof({ ...request, request_diff_digest: "sha256:changed" }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, request_budget_id: "budget-other" }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, request_policy_revision: "p2" }).decision).toBe("DENY");
  });

  it("denies replay, redirect, revoke and broker outage", () => {
    const request = loadRequest();
    expect(evaluatePresenceProof({ ...request, used_nonce: true }).reasons).toContain("replayed proof");
    expect(evaluatePresenceProof({ ...request, redirect: true }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, revoked: true }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, broker_available: false }).decision).toBe("DENY");
  });

  it("denies a canary secret on every exit and a model-visible credential", () => {
    const request = loadRequest();
    expect(evaluatePresenceProof({ ...request, secret_in_prompt: true }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, secret_in_checkpoint: true }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, secret_in_log: true }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, secret_in_artifact: true }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, secret_in_error: true }).decision).toBe("DENY");
    expect(evaluatePresenceProof({ ...request, credential_in_model_context: true }).decision).toBe("DENY");
  });

  it("marks providers without native narrow tokens as unsupported unless a bounded proxy is declared", () => {
    const request = loadRequest();
    expect(
      evaluatePresenceProof({
        ...request,
        provider_narrow_tokens: false,
        bounded_proxy: false,
      }).decision
    ).toBe("UNSUPPORTED");
    expect(
      evaluatePresenceProof({
        ...request,
        provider_narrow_tokens: false,
        bounded_proxy: true,
      }).decision
    ).toBe("ADVISORY_OK");
  });

  it("denies browser login that only hides the password", () => {
    const request = loadRequest();
    const verdict = evaluatePresenceProof({
      ...request,
      browser_login: true,
      password_hidden_only: true,
      cookie_session_isolated: false,
      post_login_action_controlled: false,
    });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("hiding the password alone is insufficient");
    expect(verdict.execute).toBe(false);
  });

  it("denies browser login without cookie/session isolation or post-login action control", () => {
    const request = loadRequest();
    expect(
      evaluatePresenceProof({
        ...request,
        browser_login: true,
        cookie_session_isolated: false,
        post_login_action_controlled: true,
        password_hidden_only: false,
      }).reasons
    ).toContain("browser login requires cookie/session isolation");
    expect(
      evaluatePresenceProof({
        ...request,
        browser_login: true,
        cookie_session_isolated: true,
        post_login_action_controlled: false,
        password_hidden_only: false,
      }).reasons
    ).toContain("browser login requires post-login action control");
  });

  it("keeps isolated browser login advisory and never executes", () => {
    const request = loadRequest();
    const verdict = evaluatePresenceProof({
      ...request,
      browser_login: true,
      cookie_session_isolated: true,
      post_login_action_controlled: true,
      password_hidden_only: false,
    });
    expect(verdict.decision).toBe("ADVISORY_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.secret_visible).toBe(false);
  });
});
