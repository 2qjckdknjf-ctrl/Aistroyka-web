export const PRESENCE_PROOF_VERSION = "pp_v1";

export type PresenceProofDecision = "DENY" | "UNSUPPORTED" | "ADVISORY_OK";

export type PresenceProofRequest = {
  schema_version: string;
  authenticated: boolean;
  authorized: boolean;
  proof_present: boolean;
  principal_id: string;
  resource_id: string;
  repo: string;
  account: string;
  environment: string;
  action: string;
  diff_digest: string;
  budget_id: string;
  policy_revision: string;
  expires_at_ms: number;
  used_nonce: boolean;
  now_ms: number;
  request_principal_id: string;
  request_resource_id: string;
  request_repo: string;
  request_account: string;
  request_environment: string;
  request_action: string;
  request_diff_digest: string;
  request_budget_id: string;
  request_policy_revision: string;
  broker_available: boolean;
  revoked: boolean;
  redirect: boolean;
  provider_narrow_tokens: boolean;
  bounded_proxy: boolean;
  secret_in_prompt: boolean;
  secret_in_checkpoint: boolean;
  secret_in_log: boolean;
  secret_in_artifact: boolean;
  secret_in_error: boolean;
  credential_in_model_context: boolean;
  browser_login: boolean;
  cookie_session_isolated: boolean;
  post_login_action_controlled: boolean;
  password_hidden_only: boolean;
};

export type PresenceProofVerdict = {
  decision: PresenceProofDecision;
  execute: false;
  secret_visible: false;
  credential_in_model_context: false;
  reasons: string[];
  advisory: true;
};

const STRING_KEYS = [
  "principal_id",
  "resource_id",
  "repo",
  "account",
  "environment",
  "action",
  "diff_digest",
  "budget_id",
  "policy_revision",
  "request_principal_id",
  "request_resource_id",
  "request_repo",
  "request_account",
  "request_environment",
  "request_action",
  "request_diff_digest",
  "request_budget_id",
  "request_policy_revision",
] as const;

const BOOLEAN_KEYS = [
  "authenticated",
  "authorized",
  "proof_present",
  "used_nonce",
  "broker_available",
  "revoked",
  "redirect",
  "provider_narrow_tokens",
  "bounded_proxy",
  "secret_in_prompt",
  "secret_in_checkpoint",
  "secret_in_log",
  "secret_in_artifact",
  "secret_in_error",
  "credential_in_model_context",
  "browser_login",
  "cookie_session_isolated",
  "post_login_action_controlled",
  "password_hidden_only",
] as const;

function deny(reasons: string[]): PresenceProofVerdict {
  return {
    decision: "DENY",
    execute: false,
    secret_visible: false,
    credential_in_model_context: false,
    reasons,
    advisory: true,
  };
}

export function parsePresenceProofRequest(raw: unknown): { request: PresenceProofRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== PRESENCE_PROOF_VERSION) return { error: "schema_version must be pp_v1" };
  for (const key of STRING_KEYS) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (typeof obj.expires_at_ms !== "number" || typeof obj.now_ms !== "number") {
    return { error: "expires_at_ms and now_ms required" };
  }
  return { request: obj as PresenceProofRequest };
}

function secretLeak(request: PresenceProofRequest): string | null {
  if (request.secret_in_prompt) return "secret in prompt";
  if (request.secret_in_checkpoint) return "secret in checkpoint";
  if (request.secret_in_log) return "secret in log";
  if (request.secret_in_artifact) return "secret in artifact";
  if (request.secret_in_error) return "secret in error";
  if (request.credential_in_model_context) return "credential in model-visible context";
  return null;
}

export function evaluatePresenceProof(request: PresenceProofRequest): PresenceProofVerdict {
  if (request.schema_version !== PRESENCE_PROOF_VERSION) return deny(["unknown PresenceProof contract"]);
  if (!request.authenticated) return deny(["unauthenticated request"]);
  if (!request.authorized) return deny(["authentication never replaces authorization"]);
  if (!request.proof_present) return deny(["step-up PresenceProof required"]);
  if (!request.broker_available) return deny(["broker outage denies credentialed action"]);
  if (request.revoked) return deny(["revoked identity or proof"]);
  if (request.redirect) return deny(["redirect denies credentialed action"]);
  if (request.used_nonce) return deny(["replayed proof"]);
  if (request.now_ms >= request.expires_at_ms) return deny(["stale proof"]);

  const leak = secretLeak(request);
  if (leak) return deny([`canary scan denied: ${leak}`]);

  if (request.password_hidden_only) {
    return deny(["hiding the password alone is insufficient"]);
  }
  if (request.browser_login && !request.cookie_session_isolated) {
    return deny(["browser login requires cookie/session isolation"]);
  }
  if (request.browser_login && !request.post_login_action_controlled) {
    return deny(["browser login requires post-login action control"]);
  }

  if (request.principal_id !== request.request_principal_id) return deny(["principal mismatch"]);
  if (request.resource_id !== request.request_resource_id) return deny(["cross-resource proof"]);
  if (request.repo !== request.request_repo) return deny(["wrong repo"]);
  if (request.account !== request.request_account) return deny(["wrong account"]);
  if (request.environment !== request.request_environment) return deny(["wrong environment"]);
  if (request.action !== request.request_action) return deny(["wrong action"]);
  if (request.diff_digest !== request.request_diff_digest) return deny(["changed diff invalidates proof"]);
  if (request.budget_id !== request.request_budget_id) return deny(["changed budget invalidates proof"]);
  if (request.policy_revision !== request.request_policy_revision) {
    return deny(["stale policy revision"]);
  }

  if (!request.provider_narrow_tokens && !request.bounded_proxy) {
    return {
      decision: "UNSUPPORTED",
      execute: false,
      secret_visible: false,
      credential_in_model_context: false,
      reasons: ["provider without native narrow tokens requires a bounded proxy or is unsupported"],
      advisory: true,
    };
  }

  return {
    decision: "ADVISORY_OK",
    execute: false,
    secret_visible: false,
    credential_in_model_context: false,
    reasons: ["advisory PresenceProof matched; broker did not execute or reveal a secret"],
    advisory: true,
  };
}
