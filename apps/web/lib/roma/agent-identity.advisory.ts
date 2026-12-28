export const AGENT_IDENTITY_VERSION = "id_v1";

export type AgentLifecycle = "ACTIVE" | "PAUSED" | "REVOKED";

export type AgentAutonomyLevel = "observe" | "propose" | "bounded" | "privileged";

export type AgentEnvironment = "local" | "staging" | "preprod" | "production";

export type AgentIdentity = {
  schema_version: string;
  agent_id: string;
  role: string;
  accountable_owner: string;
  tenant_id: string;
  project_id: string;
  approved_capability_refs: string[];
  memory_namespace: string;
  workspace_binding: string;
  environment: AgentEnvironment;
  budget_policy: string;
  autonomy_level: AgentAutonomyLevel;
  policy_version: string;
  lifecycle: AgentLifecycle;
};

export type AgentIdentityRequest = {
  schema_version: string;
  identity: AgentIdentity;
  run_id: string;
  session_id: string;
  workload_credential_id: string;
  requested_agent_id: string;
  claimed_identity_id: string;
  requested_tenant_id: string;
  requested_project_id: string;
  requested_memory_namespace: string;
  requested_workspace: string;
  requested_environment: AgentEnvironment;
  requested_capability_refs: string[];
  requested_autonomy_level: AgentAutonomyLevel;
  requested_policy_version: string;
  presented_as_presence_proof: boolean;
  owner_acting_as_agent: boolean;
};

export type AgentIdentityAdmission = {
  decision: "DENY" | "CONTRACT_OK";
  execute: false;
  merge_authorized: false;
  reasons: string[];
  advisory: true;
};

const LIFECYCLES = new Set<AgentLifecycle>(["ACTIVE", "PAUSED", "REVOKED"]);
const AUTONOMY = new Set<AgentAutonomyLevel>(["observe", "propose", "bounded", "privileged"]);
const ENVIRONMENTS = new Set<AgentEnvironment>(["local", "staging", "preprod", "production"]);
const AUTONOMY_RANK: Record<AgentAutonomyLevel, number> = {
  observe: 0,
  propose: 1,
  bounded: 2,
  privileged: 3,
};

const IDENTITY_STRINGS = [
  "agent_id",
  "role",
  "accountable_owner",
  "tenant_id",
  "project_id",
  "memory_namespace",
  "workspace_binding",
  "budget_policy",
  "policy_version",
] as const;

const REQUEST_STRINGS = [
  "run_id",
  "session_id",
  "workload_credential_id",
  "requested_agent_id",
  "claimed_identity_id",
  "requested_tenant_id",
  "requested_project_id",
  "requested_memory_namespace",
  "requested_workspace",
  "requested_policy_version",
] as const;

function deny(reasons: string[]): AgentIdentityAdmission {
  return {
    decision: "DENY",
    execute: false,
    merge_authorized: false,
    reasons,
    advisory: true,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim().length > 0);
}

export function parseAgentIdentityRequest(
  raw: unknown
): { request: AgentIdentityRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== AGENT_IDENTITY_VERSION) return { error: "schema_version must be id_v1" };
  if (!obj.identity || typeof obj.identity !== "object" || Array.isArray(obj.identity)) {
    return { error: "identity required" };
  }
  const identity = obj.identity as Record<string, unknown>;
  if (identity.schema_version !== AGENT_IDENTITY_VERSION) return { error: "identity.schema_version must be id_v1" };
  for (const key of IDENTITY_STRINGS) {
    if (!isNonEmptyString(identity[key])) return { error: `identity.${key} required` };
  }
  if (!isStringArray(identity.approved_capability_refs)) {
    return { error: "identity.approved_capability_refs required" };
  }
  if (typeof identity.environment !== "string" || !ENVIRONMENTS.has(identity.environment as AgentEnvironment)) {
    return { error: "identity.environment invalid" };
  }
  if (
    typeof identity.autonomy_level !== "string" ||
    !AUTONOMY.has(identity.autonomy_level as AgentAutonomyLevel)
  ) {
    return { error: "identity.autonomy_level invalid" };
  }
  if (typeof identity.lifecycle !== "string" || !LIFECYCLES.has(identity.lifecycle as AgentLifecycle)) {
    return { error: "identity.lifecycle invalid" };
  }
  for (const key of REQUEST_STRINGS) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.requested_environment !== "string" || !ENVIRONMENTS.has(obj.requested_environment as AgentEnvironment)) {
    return { error: "requested_environment invalid" };
  }
  if (!isStringArray(obj.requested_capability_refs)) return { error: "requested_capability_refs required" };
  if (
    typeof obj.requested_autonomy_level !== "string" ||
    !AUTONOMY.has(obj.requested_autonomy_level as AgentAutonomyLevel)
  ) {
    return { error: "requested_autonomy_level invalid" };
  }
  if (typeof obj.presented_as_presence_proof !== "boolean" || typeof obj.owner_acting_as_agent !== "boolean") {
    return { error: "identity flags required" };
  }
  return { request: obj as AgentIdentityRequest };
}

function isEphemeralId(identity: AgentIdentity, request: AgentIdentityRequest, value: string): boolean {
  return (
    value === request.run_id ||
    value === request.session_id ||
    value === request.workload_credential_id ||
    value === identity.accountable_owner
  );
}

export function evaluateAgentIdentity(request: AgentIdentityRequest): AgentIdentityAdmission {
  const identity = request.identity;
  const reasons: string[] = [];

  if (request.schema_version !== AGENT_IDENTITY_VERSION || identity.schema_version !== AGENT_IDENTITY_VERSION) {
    reasons.push("schema_version must be id_v1");
  }
  if (identity.lifecycle === "REVOKED") reasons.push("revoked identity blocks access");
  if (identity.lifecycle === "PAUSED") reasons.push("paused identity blocks access");
  if (request.owner_acting_as_agent) reasons.push("owner is not the agent");
  if (identity.accountable_owner === identity.agent_id) reasons.push("owner must not equal agent_id");
  if (request.presented_as_presence_proof) reasons.push("agent identity is not human PresenceProof");

  if (
    isEphemeralId(identity, request, identity.agent_id) ||
    isEphemeralId(identity, request, request.claimed_identity_id) ||
    request.claimed_identity_id !== identity.agent_id ||
    request.requested_agent_id !== identity.agent_id
  ) {
    reasons.push("stable agent identity is separate from run, session, and workload credential");
  }

  if (request.requested_tenant_id !== identity.tenant_id) {
    reasons.push("cross-tenant scope denies access");
  }
  if (request.requested_project_id !== identity.project_id) {
    reasons.push("cross-project scope denies access");
  }
  if (request.requested_memory_namespace !== identity.memory_namespace) {
    reasons.push("cross-tenant memory namespace denies access");
  }
  if (request.requested_workspace !== identity.workspace_binding) {
    reasons.push("cross-tenant workspace binding denies access");
  }
  if (request.requested_environment !== identity.environment) {
    reasons.push("environment mismatch denies access");
  }
  if (request.requested_policy_version !== identity.policy_version) {
    reasons.push("stale policy version denies access");
  }

  const approved = new Set(identity.approved_capability_refs);
  if (request.requested_capability_refs.some((ref) => !approved.has(ref))) {
    reasons.push("capability scope escalation denies access");
  }
  if (AUTONOMY_RANK[request.requested_autonomy_level] > AUTONOMY_RANK[identity.autonomy_level]) {
    reasons.push("autonomy scope escalation denies access");
  }

  if (reasons.length > 0) return deny(reasons);
  return {
    decision: "CONTRACT_OK",
    execute: false,
    merge_authorized: false,
    reasons: ["identity contract accepted; no execution or merge authority"],
    advisory: true,
  };
}
