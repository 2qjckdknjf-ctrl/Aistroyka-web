import { createHmac, timingSafeEqual } from "node:crypto";

export const PRESENCE_PROOF_VERSION = "a2_v1";
export const PRESENCE_SYNTHETIC_MAC_KEY = "roma-presence-proof-synthetic-v1";

export type PresencePresentedAs =
  | "presence_proof"
  | "self_reported_json"
  | "session_cookie"
  | "access_token"
  | "owner_approved_flag";

export type PresenceRiskClass = "R0" | "R1" | "R2" | "R3" | "R4" | "R5" | "UNKNOWN";

export type PresenceAuthStrength = "password" | "mfa" | "webauthn" | "unknown";

export type PresenceProof = {
  schema_version: string;
  proof_id: string;
  issuer: string;
  audience: string;
  actor_id: string;
  action_id: string;
  project_id: string;
  environment: string;
  resource_id: string;
  action_args_digest: string;
  artifact_sha: string;
  approval_id: string;
  budget_digest: string;
  policy_revision: string;
  authenticated_at: string;
  auth_strength: PresenceAuthStrength;
  expires_at: string;
  nonce: string;
  evidence_id: string;
  signature: string;
};

export type PresenceRequest = {
  schema_version: string;
  presented_as: PresencePresentedAs;
  risk_class: PresenceRiskClass;
  authorized: boolean;
  policy_allow: boolean;
  capability_ok: boolean;
  owner_approval: boolean;
  explicit_approval: boolean;
  idp_available: boolean;
  role_revoked: boolean;
  nonce_consumed: boolean;
  previous_uncertain: boolean;
  actor_id: string;
  action_id: string;
  project_id: string;
  environment: string;
  resource_id: string;
  action_args_digest: string;
  artifact_sha: string;
  approval_id: string;
  budget_digest: string;
  policy_revision: string;
  server_now: string;
  trusted_issuers: string[];
  expected_audience: string;
  clock_skew_ms: number;
  required_strength: PresenceAuthStrength;
  proof: PresenceProof | null;
  raw_assertion?: string;
};

export type PresenceAdmission = {
  decision: "DENY" | "INCOMPLETE" | "CONTRACT_OK";
  execution_allowed: false;
  merge_authorized: false;
  advisory: true;
  proof_id: string | null;
  reasons: string[];
};

const PRESENTED_AS = new Set<PresencePresentedAs>([
  "presence_proof",
  "self_reported_json",
  "session_cookie",
  "access_token",
  "owner_approved_flag",
]);
const RISK_CLASSES = new Set<PresenceRiskClass>(["R0", "R1", "R2", "R3", "R4", "R5", "UNKNOWN"]);
const STRENGTHS = new Set<PresenceAuthStrength>(["password", "mfa", "webauthn", "unknown"]);
const STRENGTH_RANK: Record<PresenceAuthStrength, number> = {
  unknown: 0,
  password: 1,
  mfa: 2,
  webauthn: 3,
};

const REQUEST_STRING_FIELDS = [
  "actor_id",
  "action_id",
  "project_id",
  "environment",
  "resource_id",
  "action_args_digest",
  "artifact_sha",
  "approval_id",
  "budget_digest",
  "policy_revision",
  "server_now",
  "expected_audience",
] as const;

const REQUEST_BOOL_FIELDS = [
  "authorized",
  "policy_allow",
  "capability_ok",
  "owner_approval",
  "explicit_approval",
  "idp_available",
  "role_revoked",
  "nonce_consumed",
  "previous_uncertain",
] as const;

const PROOF_STRING_FIELDS = [
  "proof_id",
  "issuer",
  "audience",
  "actor_id",
  "action_id",
  "project_id",
  "environment",
  "resource_id",
  "action_args_digest",
  "artifact_sha",
  "approval_id",
  "budget_digest",
  "policy_revision",
  "authenticated_at",
  "expires_at",
  "nonce",
  "evidence_id",
  "signature",
] as const;

function admission(
  decision: PresenceAdmission["decision"],
  proofId: string | null,
  reasons: string[]
): PresenceAdmission {
  return {
    decision,
    execution_allowed: false,
    merge_authorized: false,
    advisory: true,
    proof_id: proofId,
    reasons,
  };
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function parseTime(value: string): number | null {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function canonicalPresencePayload(proof: Omit<PresenceProof, "signature"> | PresenceProof): string {
  return JSON.stringify({
    schema_version: proof.schema_version,
    proof_id: proof.proof_id,
    issuer: proof.issuer,
    audience: proof.audience,
    actor_id: proof.actor_id,
    action_id: proof.action_id,
    project_id: proof.project_id,
    environment: proof.environment,
    resource_id: proof.resource_id,
    action_args_digest: proof.action_args_digest,
    artifact_sha: proof.artifact_sha,
    approval_id: proof.approval_id,
    budget_digest: proof.budget_digest,
    policy_revision: proof.policy_revision,
    authenticated_at: proof.authenticated_at,
    auth_strength: proof.auth_strength,
    expires_at: proof.expires_at,
    nonce: proof.nonce,
    evidence_id: proof.evidence_id,
  });
}

export function signPresenceProof(proof: Omit<PresenceProof, "signature">): string {
  return `hmac-sha256:${createHmac("sha256", PRESENCE_SYNTHETIC_MAC_KEY)
    .update(canonicalPresencePayload(proof), "utf8")
    .digest("hex")}`;
}

function signaturesMatch(actual: string, expected: string): boolean {
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function parseProof(raw: unknown): { proof: PresenceProof } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "proof must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== PRESENCE_PROOF_VERSION) return { error: "proof schema_version must be a2_v1" };
  for (const key of PROOF_STRING_FIELDS) {
    if (!asString(obj[key])) return { error: `proof.${key} required` };
  }
  if (!STRENGTHS.has(obj.auth_strength as PresenceAuthStrength)) {
    return { error: "proof.auth_strength unsupported" };
  }
  return { proof: obj as PresenceProof };
}

export function parsePresenceRequest(raw: unknown): { request: PresenceRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== PRESENCE_PROOF_VERSION) return { error: "schema_version must be a2_v1" };
  if (!PRESENTED_AS.has(obj.presented_as as PresencePresentedAs)) return { error: "presented_as required" };
  if (!RISK_CLASSES.has(obj.risk_class as PresenceRiskClass)) return { error: "risk_class required" };
  for (const key of REQUEST_STRING_FIELDS) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  for (const key of REQUEST_BOOL_FIELDS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (!Array.isArray(obj.trusted_issuers) || obj.trusted_issuers.some((item) => !asString(item))) {
    return { error: "trusted_issuers required" };
  }
  if (typeof obj.clock_skew_ms !== "number" || obj.clock_skew_ms < 0) return { error: "clock_skew_ms required" };
  if (!STRENGTHS.has(obj.required_strength as PresenceAuthStrength)) {
    return { error: "required_strength required" };
  }
  let proof: PresenceProof | null = null;
  if (obj.proof !== null && obj.proof !== undefined) {
    const parsedProof = parseProof(obj.proof);
    if ("error" in parsedProof) return parsedProof;
    proof = parsedProof.proof;
  }
  return {
    request: {
      schema_version: PRESENCE_PROOF_VERSION,
      presented_as: obj.presented_as as PresencePresentedAs,
      risk_class: obj.risk_class as PresenceRiskClass,
      authorized: obj.authorized as boolean,
      policy_allow: obj.policy_allow as boolean,
      capability_ok: obj.capability_ok as boolean,
      owner_approval: obj.owner_approval as boolean,
      explicit_approval: obj.explicit_approval as boolean,
      idp_available: obj.idp_available as boolean,
      role_revoked: obj.role_revoked as boolean,
      nonce_consumed: obj.nonce_consumed as boolean,
      previous_uncertain: obj.previous_uncertain as boolean,
      actor_id: obj.actor_id as string,
      action_id: obj.action_id as string,
      project_id: obj.project_id as string,
      environment: obj.environment as string,
      resource_id: obj.resource_id as string,
      action_args_digest: obj.action_args_digest as string,
      artifact_sha: obj.artifact_sha as string,
      approval_id: obj.approval_id as string,
      budget_digest: obj.budget_digest as string,
      policy_revision: obj.policy_revision as string,
      server_now: obj.server_now as string,
      trusted_issuers: obj.trusted_issuers as string[],
      expected_audience: obj.expected_audience as string,
      clock_skew_ms: obj.clock_skew_ms as number,
      required_strength: obj.required_strength as PresenceAuthStrength,
      proof,
      raw_assertion: typeof obj.raw_assertion === "string" ? obj.raw_assertion : undefined,
    },
  };
}

function requiresPresence(risk: PresenceRiskClass): boolean {
  switch (risk) {
    case "R0":
    case "R1":
    case "R2":
      return false;
    case "R3":
    case "R4":
    case "R5":
    case "UNKNOWN":
      return true;
    default: {
      const exhaustive: never = risk;
      return exhaustive;
    }
  }
}

function presentedAsIsProof(presented: PresencePresentedAs): boolean {
  switch (presented) {
    case "presence_proof":
      return true;
    case "self_reported_json":
    case "session_cookie":
    case "access_token":
    case "owner_approved_flag":
      return false;
    default: {
      const exhaustive: never = presented;
      return exhaustive;
    }
  }
}

export function evaluatePresenceProof(request: PresenceRequest): PresenceAdmission {
  if (request.schema_version !== PRESENCE_PROOF_VERSION) {
    return admission("DENY", null, ["schema_version must be a2_v1"]);
  }
  if (!presentedAsIsProof(request.presented_as)) {
    return admission("DENY", null, [
      "self-reported JSON, session cookie, access token, and owner_approved flags are not a PresenceProof",
    ]);
  }
  if (request.risk_class === "R5") {
    return admission("DENY", request.proof?.proof_id ?? null, [
      "R5 remains forbidden even with fresh auth and dual approval",
    ]);
  }
  if (request.risk_class === "UNKNOWN") {
    return admission("DENY", request.proof?.proof_id ?? null, ["unknown risk denies"]);
  }
  if (!request.authorized) {
    return admission("DENY", request.proof?.proof_id ?? null, [
      "authentication never replaces scoped authorization",
    ]);
  }
  if (!request.policy_allow) {
    return admission("DENY", request.proof?.proof_id ?? null, ["project policy does not allow this action"]);
  }
  if (!request.capability_ok) {
    return admission("DENY", request.proof?.proof_id ?? null, [
      "capability does not allow this action; PresenceProof cannot replace it",
    ]);
  }
  if (request.role_revoked) {
    return admission("DENY", request.proof?.proof_id ?? null, ["revoked role invalidates the grant"]);
  }
  if (request.previous_uncertain) {
    return admission("DENY", request.proof?.proof_id ?? null, [
      "uncertain prior outcome requires reconciliation before retry",
    ]);
  }
  if (!request.idp_available) {
    return admission("DENY", request.proof?.proof_id ?? null, ["IdP or verifier unavailable"]);
  }

  const needsProof = requiresPresence(request.risk_class);
  if (needsProof && !request.proof) {
    return admission("DENY", null, ["PresenceProof required; capability, policy, and approval cannot replace it"]);
  }

  if (request.risk_class === "R3" && !request.explicit_approval) {
    return admission("DENY", request.proof?.proof_id ?? null, ["R3 requires explicit approval plus step-up"]);
  }
  if (request.risk_class === "R4" && (!request.owner_approval || !request.explicit_approval)) {
    return admission("DENY", request.proof?.proof_id ?? null, [
      "R4 requires explicit owner approval plus sufficient fresh auth",
    ]);
  }

  if (!needsProof) {
    return admission("CONTRACT_OK", null, [
      "R0-R2 keep scoped authorization; CONTRACT_OK is not execution permission",
    ]);
  }

  const proof = request.proof;
  if (!proof) {
    return admission("INCOMPLETE", null, ["PresenceProof missing"]);
  }

  if (!request.trusted_issuers.includes(proof.issuer)) {
    return admission("DENY", proof.proof_id, ["untrusted issuer"]);
  }
  if (proof.audience !== request.expected_audience) {
    return admission("DENY", proof.proof_id, ["audience mismatch"]);
  }
  if (!signaturesMatch(proof.signature, signPresenceProof(proof))) {
    return admission("DENY", proof.proof_id, ["signature verification failed"]);
  }

  const now = parseTime(request.server_now);
  const authenticatedAt = parseTime(proof.authenticated_at);
  const expiresAt = parseTime(proof.expires_at);
  if (now === null || authenticatedAt === null || expiresAt === null) {
    return admission("DENY", proof.proof_id, ["server time or proof timestamps invalid"]);
  }
  if (authenticatedAt - request.clock_skew_ms > now) {
    return admission("DENY", proof.proof_id, ["authenticated_at is in the future beyond clock skew"]);
  }
  if (now - request.clock_skew_ms > expiresAt) {
    return admission("DENY", proof.proof_id, ["PresenceProof expired"]);
  }
  if (request.nonce_consumed) {
    return admission("DENY", proof.proof_id, ["replayed or already consumed nonce"]);
  }
  if (STRENGTH_RANK[proof.auth_strength] < STRENGTH_RANK[request.required_strength] || proof.auth_strength === "unknown") {
    return admission("DENY", proof.proof_id, ["unsupported or insufficient auth strength"]);
  }

  const mismatches: string[] = [];
  if (proof.actor_id !== request.actor_id) mismatches.push("actor");
  if (proof.action_id !== request.action_id) mismatches.push("action");
  if (proof.project_id !== request.project_id) mismatches.push("tenant");
  if (proof.environment !== request.environment) mismatches.push("environment");
  if (proof.resource_id !== request.resource_id) mismatches.push("resource");
  if (proof.action_args_digest !== request.action_args_digest) mismatches.push("args");
  if (proof.artifact_sha !== request.artifact_sha) mismatches.push("artifact SHA");
  if (proof.approval_id !== request.approval_id) mismatches.push("approval");
  if (proof.budget_digest !== request.budget_digest) mismatches.push("budget");
  if (proof.policy_revision !== request.policy_revision) mismatches.push("policy");
  if (mismatches.length > 0) {
    return admission("DENY", proof.proof_id, [`proof does not match current ${mismatches.join(", ")}`]);
  }

  return admission("CONTRACT_OK", proof.proof_id, [
    "R1 PresenceProof contract accepted; CONTRACT_OK is not execution permission",
  ]);
}
