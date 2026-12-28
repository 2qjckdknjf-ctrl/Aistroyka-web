export const CAPABILITY_LIFECYCLE_VERSION = "cl_v1";

export type CapabilityLifecycleState =
  | "DISCOVERED"
  | "UNTRUSTED"
  | "EVALUATION"
  | "APPROVED"
  | "ENABLED"
  | "SUSPENDED"
  | "REVOKED";

export type CapabilityLifecycleIntent = "call" | "transition";
export type CapabilityActorRole = "executor" | "authorized_enable_actor" | "independent_reviewer";
export type CapabilityLifecycleDecision = "DENY" | "BLOCKED" | "REVALIDATE" | "CONTRACT_OK";

export type CapabilityLifecycleRequest = {
  schema_version: string;
  capability_id: string;
  publisher: string;
  source: string;
  revision: string;
  content_digest: string;
  schema_digest: string;
  tool_name: string;
  known_tools: string[];
  lifecycle_state: CapabilityLifecycleState;
  previous_state: CapabilityLifecycleState;
  requested_permissions: string[];
  approved_permissions: string[];
  org_permissions: string[];
  project_permissions: string[];
  task_permissions: string[];
  session_permissions: string[];
  deny_org: boolean;
  deny_project: boolean;
  deny_task: boolean;
  deny_session: boolean;
  dependencies: string[];
  previous_dependencies: string[];
  revoked_dependencies: string[];
  network_targets: string[];
  previous_network_targets: string[];
  approved_network_targets: string[];
  environments: string[];
  approved_environment: string;
  request_environment: string;
  sandbox_compatible: boolean;
  provenance: string;
  evidence_digest: string;
  current_evidence_digest: string;
  reviewer_id: string;
  project_id: string;
  tenant_id: string;
  approval_project_id: string;
  approval_tenant_id: string;
  approval_environment: string;
  expires_at_ms: number;
  now_ms: number;
  actor_id: string;
  actor_role: CapabilityActorRole;
  owner_authorized: boolean;
  intent: CapabilityLifecycleIntent;
  previous_revision: string;
  previous_content_digest: string;
  previous_schema_digest: string;
  previous_permissions: string[];
  previous_tool_schema_digest: string;
  tool_schema_digest: string;
  alias: string;
  server_side_discovery: boolean;
  runtime_update: boolean;
  new_functions_silently_enabled: boolean;
  registry_available: boolean;
  registry_status_known: boolean;
  session_active: boolean;
  mid_run_suspended: boolean;
  in_flight_side_effect: boolean;
  previous_enabled: boolean;
  new_review: boolean;
  reenable_with_new_evaluation: boolean;
};

export type CapabilityLifecycleVerdict = {
  decision: CapabilityLifecycleDecision;
  execute: false;
  enable_applied: false;
  advisory: true;
  reasons: string[];
};

const STATES = new Set<CapabilityLifecycleState>([
  "DISCOVERED",
  "UNTRUSTED",
  "EVALUATION",
  "APPROVED",
  "ENABLED",
  "SUSPENDED",
  "REVOKED",
]);
const INTENTS = new Set<CapabilityLifecycleIntent>(["call", "transition"]);
const ACTOR_ROLES = new Set<CapabilityActorRole>([
  "executor",
  "authorized_enable_actor",
  "independent_reviewer",
]);
const DIGEST = /^sha256:[A-Za-z0-9._:-]{8,}$/;

const STRING_KEYS = [
  "capability_id",
  "publisher",
  "source",
  "revision",
  "content_digest",
  "schema_digest",
  "tool_name",
  "approved_environment",
  "request_environment",
  "provenance",
  "evidence_digest",
  "current_evidence_digest",
  "reviewer_id",
  "project_id",
  "tenant_id",
  "approval_project_id",
  "approval_tenant_id",
  "approval_environment",
  "actor_id",
  "previous_revision",
  "previous_content_digest",
  "previous_schema_digest",
  "previous_tool_schema_digest",
  "tool_schema_digest",
  "alias",
] as const;

const BOOLEAN_KEYS = [
  "deny_org",
  "deny_project",
  "deny_task",
  "deny_session",
  "sandbox_compatible",
  "owner_authorized",
  "server_side_discovery",
  "runtime_update",
  "new_functions_silently_enabled",
  "registry_available",
  "registry_status_known",
  "session_active",
  "mid_run_suspended",
  "in_flight_side_effect",
  "previous_enabled",
  "new_review",
  "reenable_with_new_evaluation",
] as const;

const ARRAY_KEYS = [
  "known_tools",
  "requested_permissions",
  "approved_permissions",
  "org_permissions",
  "project_permissions",
  "task_permissions",
  "session_permissions",
  "dependencies",
  "previous_dependencies",
  "revoked_dependencies",
  "network_targets",
  "previous_network_targets",
  "approved_network_targets",
  "environments",
  "previous_permissions",
] as const;

const ALLOWED_TRANSITIONS: Record<CapabilityLifecycleState, CapabilityLifecycleState[]> = {
  DISCOVERED: ["UNTRUSTED"],
  UNTRUSTED: ["EVALUATION"],
  EVALUATION: ["APPROVED", "UNTRUSTED"],
  APPROVED: ["ENABLED", "SUSPENDED", "REVOKED"],
  ENABLED: ["SUSPENDED", "REVOKED"],
  SUSPENDED: ["ENABLED", "REVOKED"],
  REVOKED: ["EVALUATION"],
};

function verdict(
  decision: CapabilityLifecycleDecision,
  reasons: string[]
): CapabilityLifecycleVerdict {
  return {
    decision,
    execute: false,
    enable_applied: false,
    advisory: true,
    reasons,
  };
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    return null;
  }
  return value.map((item) => item.trim());
}

function sameMembers(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const sortedLeft = [...left].sort();
  const sortedRight = [...right].sort();
  return sortedLeft.every((item, index) => item === sortedRight[index]);
}

function intersect(lists: string[][]): Set<string> {
  if (lists.length === 0) return new Set();
  return lists.slice(1).reduce((acc, list) => {
    const next = new Set(list);
    return new Set([...acc].filter((item) => next.has(item)));
  }, new Set(lists[0]));
}

function subset(items: string[], allowed: Set<string> | string[]): boolean {
  const allowedSet = allowed instanceof Set ? allowed : new Set(allowed);
  return items.every((item) => allowedSet.has(item));
}

export function parseCapabilityLifecycleRequest(
  raw: unknown
): { request: CapabilityLifecycleRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== CAPABILITY_LIFECYCLE_VERSION) {
    return { error: "schema_version must be cl_v1" };
  }
  for (const key of STRING_KEYS) {
    if (typeof obj[key] !== "string") return { error: `${key} required` };
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  const arrays: Record<(typeof ARRAY_KEYS)[number], string[]> = {
    known_tools: [],
    requested_permissions: [],
    approved_permissions: [],
    org_permissions: [],
    project_permissions: [],
    task_permissions: [],
    session_permissions: [],
    dependencies: [],
    previous_dependencies: [],
    revoked_dependencies: [],
    network_targets: [],
    previous_network_targets: [],
    approved_network_targets: [],
    environments: [],
    previous_permissions: [],
  };
  for (const key of ARRAY_KEYS) {
    const parsed = asStringArray(obj[key]);
    if (!parsed) return { error: `${key} required` };
    arrays[key] = parsed;
  }
  if (!STATES.has(obj.lifecycle_state as CapabilityLifecycleState)) {
    return { error: "lifecycle_state invalid" };
  }
  if (!STATES.has(obj.previous_state as CapabilityLifecycleState)) {
    return { error: "previous_state invalid" };
  }
  if (!INTENTS.has(obj.intent as CapabilityLifecycleIntent)) return { error: "intent invalid" };
  if (!ACTOR_ROLES.has(obj.actor_role as CapabilityActorRole)) return { error: "actor_role invalid" };
  if (typeof obj.expires_at_ms !== "number" || !Number.isFinite(obj.expires_at_ms)) {
    return { error: "expires_at_ms required" };
  }
  if (typeof obj.now_ms !== "number" || !Number.isFinite(obj.now_ms)) return { error: "now_ms required" };

  return {
    request: {
      schema_version: CAPABILITY_LIFECYCLE_VERSION,
      capability_id: String(obj.capability_id).trim(),
      publisher: String(obj.publisher).trim(),
      source: String(obj.source).trim(),
      revision: String(obj.revision).trim(),
      content_digest: String(obj.content_digest).trim(),
      schema_digest: String(obj.schema_digest).trim(),
      tool_name: String(obj.tool_name).trim(),
      known_tools: arrays.known_tools,
      lifecycle_state: obj.lifecycle_state as CapabilityLifecycleState,
      previous_state: obj.previous_state as CapabilityLifecycleState,
      requested_permissions: arrays.requested_permissions,
      approved_permissions: arrays.approved_permissions,
      org_permissions: arrays.org_permissions,
      project_permissions: arrays.project_permissions,
      task_permissions: arrays.task_permissions,
      session_permissions: arrays.session_permissions,
      deny_org: obj.deny_org as boolean,
      deny_project: obj.deny_project as boolean,
      deny_task: obj.deny_task as boolean,
      deny_session: obj.deny_session as boolean,
      dependencies: arrays.dependencies,
      previous_dependencies: arrays.previous_dependencies,
      revoked_dependencies: arrays.revoked_dependencies,
      network_targets: arrays.network_targets,
      previous_network_targets: arrays.previous_network_targets,
      approved_network_targets: arrays.approved_network_targets,
      environments: arrays.environments,
      approved_environment: String(obj.approved_environment).trim(),
      request_environment: String(obj.request_environment).trim(),
      sandbox_compatible: obj.sandbox_compatible as boolean,
      provenance: String(obj.provenance).trim(),
      evidence_digest: String(obj.evidence_digest).trim(),
      current_evidence_digest: String(obj.current_evidence_digest).trim(),
      reviewer_id: String(obj.reviewer_id).trim(),
      project_id: String(obj.project_id).trim(),
      tenant_id: String(obj.tenant_id).trim(),
      approval_project_id: String(obj.approval_project_id).trim(),
      approval_tenant_id: String(obj.approval_tenant_id).trim(),
      approval_environment: String(obj.approval_environment).trim(),
      expires_at_ms: obj.expires_at_ms,
      now_ms: obj.now_ms,
      actor_id: String(obj.actor_id).trim(),
      actor_role: obj.actor_role as CapabilityActorRole,
      owner_authorized: obj.owner_authorized as boolean,
      intent: obj.intent as CapabilityLifecycleIntent,
      previous_revision: String(obj.previous_revision).trim(),
      previous_content_digest: String(obj.previous_content_digest).trim(),
      previous_schema_digest: String(obj.previous_schema_digest).trim(),
      previous_permissions: arrays.previous_permissions,
      previous_tool_schema_digest: String(obj.previous_tool_schema_digest).trim(),
      tool_schema_digest: String(obj.tool_schema_digest).trim(),
      alias: String(obj.alias).trim(),
      server_side_discovery: obj.server_side_discovery as boolean,
      runtime_update: obj.runtime_update as boolean,
      new_functions_silently_enabled: obj.new_functions_silently_enabled as boolean,
      registry_available: obj.registry_available as boolean,
      registry_status_known: obj.registry_status_known as boolean,
      session_active: obj.session_active as boolean,
      mid_run_suspended: obj.mid_run_suspended as boolean,
      in_flight_side_effect: obj.in_flight_side_effect as boolean,
      previous_enabled: obj.previous_enabled as boolean,
      new_review: obj.new_review as boolean,
      reenable_with_new_evaluation: obj.reenable_with_new_evaluation as boolean,
    },
  };
}

function identityChanged(request: CapabilityLifecycleRequest): boolean {
  return (
    request.revision !== request.previous_revision ||
    request.content_digest !== request.previous_content_digest ||
    request.schema_digest !== request.previous_schema_digest ||
    request.tool_schema_digest !== request.previous_tool_schema_digest ||
    !sameMembers(request.requested_permissions, request.previous_permissions) ||
    !sameMembers(request.dependencies, request.previous_dependencies) ||
    !sameMembers(request.network_targets, request.previous_network_targets)
  );
}

export function evaluateCapabilityLifecycle(
  request: CapabilityLifecycleRequest
): CapabilityLifecycleVerdict {
  if (request.schema_version !== CAPABILITY_LIFECYCLE_VERSION) {
    return verdict("DENY", ["unknown capability lifecycle contract"]);
  }
  if (!request.registry_available) {
    return verdict("BLOCKED", ["unavailable registry does not fall back to allow"]);
  }
  if (!request.registry_status_known) {
    return verdict("BLOCKED", ["unknown registry status does not fall back to allow"]);
  }
  if (!request.capability_id || !request.publisher || !request.source || !request.revision) {
    return verdict("DENY", ["registry key incomplete"]);
  }
  if (!DIGEST.test(request.content_digest) || !DIGEST.test(request.schema_digest)) {
    return verdict("DENY", ["content and schema digests required"]);
  }
  if (request.alias === "latest" || request.revision === "latest") {
    return verdict("DENY", ["latest alias does not bypass pinned review"]);
  }
  if (request.server_side_discovery && !request.known_tools.includes(request.tool_name)) {
    return verdict("DENY", ["server-side tool discovery does not bypass review"]);
  }
  if (!request.known_tools.includes(request.tool_name)) {
    return verdict("DENY", ["unknown tool"]);
  }
  if (request.now_ms >= request.expires_at_ms) {
    return verdict("DENY", ["capability decision expired"]);
  }
  if (
    request.deny_org ||
    request.deny_project ||
    request.deny_task ||
    request.deny_session
  ) {
    return verdict("DENY", ["any deny in org/project/task/session policy wins"]);
  }

  const effective = intersect([
    request.org_permissions,
    request.project_permissions,
    request.task_permissions,
    request.session_permissions,
    request.approved_permissions,
  ]);
  if (!subset(request.requested_permissions, effective)) {
    return verdict("DENY", ["effective permissions are the intersection; expansion is denied"]);
  }
  if (!subset(request.requested_permissions, request.approved_permissions)) {
    return verdict("DENY", ["permission expansion"]);
  }
  if (!subset(request.network_targets, request.approved_network_targets)) {
    return verdict("DENY", ["network or egress expansion"]);
  }
  if (!request.sandbox_compatible) {
    return verdict("DENY", ["sandbox compatibility required"]);
  }
  if (!request.provenance || !request.reviewer_id) {
    return verdict("DENY", ["provenance and reviewer required"]);
  }
  if (
    request.project_id !== request.approval_project_id ||
    request.tenant_id !== request.approval_tenant_id
  ) {
    return verdict("DENY", ["approval is scoped to project and tenant"]);
  }
  if (
    request.request_environment !== request.approved_environment ||
    request.approval_environment !== request.approved_environment ||
    !request.environments.includes(request.request_environment)
  ) {
    return verdict("DENY", ["cross-environment approval"]);
  }
  if (request.revoked_dependencies.length > 0) {
    return verdict("DENY", ["revoked dependency"]);
  }
  if (request.evidence_digest !== request.current_evidence_digest) {
    return verdict("REVALIDATE", ["stale evidence"]);
  }
  if (identityChanged(request) && !request.new_review) {
    return verdict("DENY", ["changed capability cannot inherit enabled status"]);
  }
  if (request.runtime_update && request.new_functions_silently_enabled) {
    return verdict("DENY", ["runtime update cannot silently enable new functions"]);
  }

  if (request.intent === "call") {
    if (request.lifecycle_state === "REVOKED" || request.previous_state === "REVOKED") {
      return verdict("DENY", ["revoked capability"]);
    }
    if (request.lifecycle_state === "SUSPENDED" || request.mid_run_suspended) {
      return verdict("DENY", [
        request.in_flight_side_effect
          ? "mid-run suspension blocks new calls; in-flight side effects require reconciliation"
          : "mid-run suspension blocks new calls",
      ]);
    }
    if (request.lifecycle_state !== "ENABLED") {
      return verdict("DENY", ["approved-but-disabled capability does not execute"]);
    }
    return verdict("CONTRACT_OK", [
      "advisory lifecycle contract matched; execution remains denied",
    ]);
  }

  const allowed = ALLOWED_TRANSITIONS[request.previous_state];
  if (!allowed.includes(request.lifecycle_state)) {
    return verdict("DENY", ["illegal lifecycle transition"]);
  }
  if (request.lifecycle_state === "ENABLED") {
    if (request.actor_role === "executor") {
      return verdict("DENY", ["executor cannot enable a capability"]);
    }
    if (request.actor_role !== "authorized_enable_actor" || !request.owner_authorized) {
      return verdict("DENY", ["enable requires an authorized actor and owner approval"]);
    }
    if (request.previous_state === "SUSPENDED" && !request.reenable_with_new_evaluation) {
      return verdict("DENY", ["re-enable requires a new evaluation and approval"]);
    }
    if (identityChanged(request) && !request.new_review) {
      return verdict("DENY", ["changed capability cannot inherit enabled status"]);
    }
  }

  return verdict("CONTRACT_OK", [
    "advisory lifecycle transition matched; enable and execution remain denied",
  ]);
}
