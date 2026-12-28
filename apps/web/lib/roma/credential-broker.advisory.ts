import { containsSecrets } from "@/lib/platform/ai-governance/secret-detection";

export const CREDENTIAL_BROKER_VERSION = "cb_v1";

export type PresenceProof = {
  principal_id: string;
  resource: string;
  action: string;
  diff_digest: string;
  budget: string;
  policy: string;
  expires_at_ms: number;
  nonce: string;
  used: boolean;
};

export type BrokerExits = {
  prompt: string;
  checkpoint: string;
  log: string;
  artifact: string;
  error: string;
};

export type CredentialBrokerRequest = {
  schema_version: string;
  authenticated: boolean;
  authorized: boolean;
  principal_id: string;
  resource: string;
  action: string;
  repo: string;
  account: string;
  environment: string;
  expected_repo: string;
  expected_account: string;
  expected_environment: string;
  expected_action: string;
  expected_diff_digest: string;
  expected_budget: string;
  expected_policy: string;
  proof: PresenceProof;
  now_ms: number;
  redirected: boolean;
  revoked: boolean;
  provider_outage: boolean;
  provider_narrow_token: boolean;
  bounded_proxy: boolean;
  browser_login: boolean;
  cookie_isolated: boolean;
  post_login_action_control: boolean;
  canary: string;
  exits: BrokerExits;
};

export type CredentialBrokerAdmission = {
  decision: "DENY" | "BLOCKED" | "CONTRACT_OK";
  execute: false;
  inject_credential: false;
  model_visible_secret: false;
  reasons: string[];
  advisory: true;
};

function deny(
  decision: CredentialBrokerAdmission["decision"],
  reasons: string[]
): CredentialBrokerAdmission {
  return {
    decision,
    execute: false,
    inject_credential: false,
    model_visible_secret: false,
    reasons,
    advisory: true,
  };
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function parseProof(raw: unknown): PresenceProof | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "proof must be an object" };
  const obj = raw as Record<string, unknown>;
  const principalId = asString(obj.principal_id);
  const resource = asString(obj.resource);
  const action = asString(obj.action);
  const diffDigest = asString(obj.diff_digest);
  const budget = asString(obj.budget);
  const policy = asString(obj.policy);
  const nonce = asString(obj.nonce);
  if (!principalId || !resource || !action || !diffDigest || !budget || !policy || !nonce) {
    return { error: "proof missing bound fields" };
  }
  if (typeof obj.expires_at_ms !== "number") return { error: "proof expires_at_ms required" };
  if (typeof obj.used !== "boolean") return { error: "proof used required" };
  return {
    principal_id: principalId,
    resource,
    action,
    diff_digest: diffDigest,
    budget,
    policy,
    expires_at_ms: obj.expires_at_ms,
    nonce,
    used: obj.used,
  };
}

function parseExits(raw: unknown): { exits: BrokerExits } | { parseError: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { parseError: "exits must be an object" };
  const obj = raw as Record<string, unknown>;
  const prompt = typeof obj.prompt === "string" ? obj.prompt : null;
  const checkpoint = typeof obj.checkpoint === "string" ? obj.checkpoint : null;
  const log = typeof obj.log === "string" ? obj.log : null;
  const artifact = typeof obj.artifact === "string" ? obj.artifact : null;
  const error = typeof obj.error === "string" ? obj.error : null;
  if (prompt === null || checkpoint === null || log === null || artifact === null || error === null) {
    return { parseError: "exits required" };
  }
  return { exits: { prompt, checkpoint, log, artifact, error } };
}

export function parseCredentialBrokerRequest(
  raw: unknown
): { request: CredentialBrokerRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== CREDENTIAL_BROKER_VERSION) return { error: "schema_version must be cb_v1" };
  for (const key of [
    "principal_id",
    "resource",
    "action",
    "repo",
    "account",
    "environment",
    "expected_repo",
    "expected_account",
    "expected_environment",
    "expected_action",
    "expected_diff_digest",
    "expected_budget",
    "expected_policy",
    "canary",
  ] as const) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  for (const key of [
    "authenticated",
    "authorized",
    "redirected",
    "revoked",
    "provider_outage",
    "provider_narrow_token",
    "bounded_proxy",
    "browser_login",
    "cookie_isolated",
    "post_login_action_control",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (typeof obj.now_ms !== "number") return { error: "now_ms required" };
  const proof = parseProof(obj.proof);
  if ("error" in proof) return proof;
  const exits = parseExits(obj.exits);
  if ("parseError" in exits) return { error: exits.parseError };
  return {
    request: {
      schema_version: CREDENTIAL_BROKER_VERSION,
      authenticated: obj.authenticated as boolean,
      authorized: obj.authorized as boolean,
      principal_id: String(obj.principal_id),
      resource: String(obj.resource),
      action: String(obj.action),
      repo: String(obj.repo),
      account: String(obj.account),
      environment: String(obj.environment),
      expected_repo: String(obj.expected_repo),
      expected_account: String(obj.expected_account),
      expected_environment: String(obj.expected_environment),
      expected_action: String(obj.expected_action),
      expected_diff_digest: String(obj.expected_diff_digest),
      expected_budget: String(obj.expected_budget),
      expected_policy: String(obj.expected_policy),
      proof,
      now_ms: obj.now_ms,
      redirected: obj.redirected as boolean,
      revoked: obj.revoked as boolean,
      provider_outage: obj.provider_outage as boolean,
      provider_narrow_token: obj.provider_narrow_token as boolean,
      bounded_proxy: obj.bounded_proxy as boolean,
      browser_login: obj.browser_login as boolean,
      cookie_isolated: obj.cookie_isolated as boolean,
      post_login_action_control: obj.post_login_action_control as boolean,
      canary: String(obj.canary),
      exits: exits.exits,
    },
  };
}

function exitValues(exits: BrokerExits): string[] {
  return [exits.prompt, exits.checkpoint, exits.log, exits.artifact, exits.error];
}

export function evaluateCredentialBroker(request: CredentialBrokerRequest): CredentialBrokerAdmission {
  if (request.schema_version !== CREDENTIAL_BROKER_VERSION) {
    return deny("DENY", ["schema_version must be cb_v1"]);
  }
  if (request.authenticated && !request.authorized) {
    return deny("DENY", ["authentication never replaces authorization"]);
  }
  if (!request.authenticated || !request.authorized) {
    return deny("DENY", ["authenticated and authorized principal required"]);
  }
  if (request.revoked) return deny("DENY", ["revoked broker grant"]);
  if (request.redirected) return deny("DENY", ["redirect denies credentialed action"]);
  if (request.provider_outage) return deny("BLOCKED", ["provider outage blocks credentialed action"]);
  if (
    request.repo !== request.expected_repo ||
    request.account !== request.expected_account ||
    request.environment !== request.expected_environment ||
    request.action !== request.expected_action
  ) {
    return deny("DENY", ["wrong repo, account, environment, or action"]);
  }
  const proof = request.proof;
  if (
    proof.principal_id !== request.principal_id ||
    proof.resource !== request.resource ||
    proof.action !== request.action ||
    proof.diff_digest !== request.expected_diff_digest ||
    proof.budget !== request.expected_budget ||
    proof.policy !== request.expected_policy
  ) {
    return deny("DENY", ["cross-resource or unbound presence proof"]);
  }
  if (proof.used) return deny("DENY", ["replayed presence proof"]);
  if (request.now_ms >= proof.expires_at_ms) return deny("DENY", ["stale presence proof"]);
  if (!request.provider_narrow_token && !request.bounded_proxy) {
    return deny("DENY", ["provider without a narrow token is unsupported unless a bounded proxy is declared"]);
  }
  if (request.browser_login && (!request.cookie_isolated || !request.post_login_action_control)) {
    return deny("DENY", ["browser login requires cookie isolation and post-login action control"]);
  }
  const exits = exitValues(request.exits);
  if (exits.some((value) => value.includes(request.canary)) || containsSecrets(...exits)) {
    return deny("DENY", ["canary or secret detected on a broker exit"]);
  }
  return {
    decision: "CONTRACT_OK",
    execute: false,
    inject_credential: false,
    model_visible_secret: false,
    reasons: ["R1 broker contract accepted; credential stays outside model-visible context"],
    advisory: true,
  };
}
