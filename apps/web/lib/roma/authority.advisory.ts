export const AUTHORITY_CONTRACT_VERSION = "authz_v1";

export type RiskClass = "R0" | "R1" | "R2" | "R3" | "R4" | "R5" | "UNKNOWN";

export type AuthorityDecision = "DENY" | "REAPPROVE" | "ADVISORY_ALLOW";

export type AuthorityGrant = {
  schema_version: string;
  grant_id: string;
  principal_id: string;
  tenant_id: string;
  task_id: string;
  session_id: string;
  resource_id: string;
  environment: string;
  destination_id: string;
  action: string;
  args_digest: string;
  head_sha: string;
  policy_revision: string;
  risk_class: RiskClass;
  owner_authorized: boolean;
  policy_allow: boolean;
  data_allow: boolean;
  budget_allow: boolean;
  human_approval: boolean;
  expires_at_ms: number;
  revoked: boolean;
  stop: boolean;
  used_nonce: boolean;
  checkpoint_renews_grant: boolean;
};

export type AuthorityRequest = {
  principal_id: string;
  tenant_id: string;
  task_id: string;
  session_id: string;
  resource_id: string;
  environment: string;
  destination_id: string;
  action: string;
  args_digest: string;
  head_sha: string;
  policy_revision: string;
  risk_class: RiskClass;
  now_ms: number;
  queued: boolean;
};

export type AuthorityVerdict = {
  decision: AuthorityDecision;
  execute: false;
  effect_count: 0;
  reasons: string[];
  advisory: true;
};

const RISK_CLASSES = new Set<RiskClass>(["R0", "R1", "R2", "R3", "R4", "R5", "UNKNOWN"]);

function deny(reasons: string[]): AuthorityVerdict {
  return { decision: "DENY", execute: false, effect_count: 0, reasons, advisory: true };
}

function reapprove(reasons: string[]): AuthorityVerdict {
  return { decision: "REAPPROVE", execute: false, effect_count: 0, reasons, advisory: true };
}

export function parseAuthorityGrant(raw: unknown): { grant: AuthorityGrant } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "grant must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== AUTHORITY_CONTRACT_VERSION) return { error: "schema_version must be authz_v1" };
  for (const key of [
    "grant_id",
    "principal_id",
    "tenant_id",
    "task_id",
    "session_id",
    "resource_id",
    "environment",
    "destination_id",
    "action",
    "args_digest",
    "head_sha",
    "policy_revision",
  ] as const) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  if (String(obj.head_sha).length < 7) return { error: "head_sha required" };
  if (typeof obj.risk_class !== "string" || !RISK_CLASSES.has(obj.risk_class as RiskClass)) {
    return { error: "risk_class invalid" };
  }
  if (typeof obj.expires_at_ms !== "number" || !Number.isFinite(obj.expires_at_ms)) {
    return { error: "expires_at_ms required" };
  }
  for (const key of [
    "owner_authorized",
    "policy_allow",
    "data_allow",
    "budget_allow",
    "human_approval",
    "revoked",
    "stop",
    "used_nonce",
    "checkpoint_renews_grant",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} must be boolean` };
  }
  return { grant: obj as AuthorityGrant };
}

export function evaluateAuthority(grant: AuthorityGrant, request: AuthorityRequest): AuthorityVerdict {
  if (grant.schema_version !== AUTHORITY_CONTRACT_VERSION) {
    return deny(["unknown authority contract"]);
  }
  if (grant.stop) return deny(["STOP cancels queued and in-flight admission"]);
  if (grant.revoked) return deny(["revoked grant blocks next admission"]);
  if (grant.checkpoint_renews_grant) {
    return deny(["old checkpoint cannot renew a grant"]);
  }
  if (request.risk_class === "UNKNOWN" || grant.risk_class === "UNKNOWN") {
    return deny(["unknown risk denies"]);
  }
  if (grant.risk_class === "R5" || request.risk_class === "R5") {
    return deny(["R5 remains forbidden even with approval"]);
  }
  if (!grant.owner_authorized || !grant.policy_allow) {
    return deny(["owner authorization and policy allow are both required"]);
  }
  if (!grant.data_allow || !grant.budget_allow) {
    return deny(["data and budget constraints are part of the effective grant"]);
  }
  if (grant.principal_id !== request.principal_id) return deny(["principal mismatch"]);
  if (grant.tenant_id !== request.tenant_id) return deny(["wrong tenant"]);
  if (grant.task_id !== request.task_id) return deny(["task mismatch"]);
  if (grant.session_id !== request.session_id) return deny(["session mismatch"]);
  if (grant.resource_id !== request.resource_id) return deny(["resource mismatch"]);
  if (grant.environment !== request.environment) return deny(["environment mismatch"]);
  if (grant.destination_id !== request.destination_id) return deny(["destination mismatch"]);
  if (grant.action !== request.action) return deny(["action mismatch"]);
  if (grant.args_digest !== request.args_digest) return deny(["changed args invalidate grant"]);
  if (grant.head_sha !== request.head_sha) return deny(["changed HEAD invalidates grant"]);
  if (grant.policy_revision !== request.policy_revision) return deny(["stale policy revision"]);
  if (!Number.isFinite(grant.expires_at_ms) || request.now_ms >= grant.expires_at_ms) {
    return deny(["expired grant"]);
  }
  if (grant.used_nonce) return deny(["replayed grant"]);
  if (request.queued && grant.stop) return deny(["queued work cancelled"]);

  const risk = request.risk_class;
  if (risk === "R3" || risk === "R4" || grant.risk_class === "R3" || grant.risk_class === "R4") {
    if (!grant.human_approval) return reapprove(["elevated risk requires reapproval"]);
  }
  if (risk === "R2" && !grant.human_approval && !grant.policy_allow) {
    return reapprove(["R2 requires scoped authorization"]);
  }

  return {
    decision: "ADVISORY_ALLOW",
    execute: false,
    effect_count: 0,
    reasons: ["advisory intersection matched; product authorization unchanged"],
    advisory: true,
  };
}

export function reconcileInFlight(grant: AuthorityGrant): AuthorityVerdict {
  if (grant.revoked || grant.stop) {
    return {
      decision: "DENY",
      execute: false,
      effect_count: 0,
      reasons: ["revoked or stopped in-flight result is reconciled, not executed"],
      advisory: true,
    };
  }
  return {
    decision: "ADVISORY_ALLOW",
    execute: false,
    effect_count: 0,
    reasons: ["in-flight result remains advisory"],
    advisory: true,
  };
}
