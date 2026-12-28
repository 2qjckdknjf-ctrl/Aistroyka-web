export const UNATTENDED_LIFECYCLE_VERSION = "ul_v1";

export type UnattendedLifecycle = "ACTIVE" | "PAUSED" | "REVOKED";
export type UnattendedDecision = "DENY" | "BLOCKED" | "WAITING_FOR_APPROVAL" | "CONTRACT_OK";
export type UnattendedActionClass = "read" | "analyze" | "privileged";

export type UnattendedLifecycleRequest = {
  schema_version: string;
  agent_id: string;
  owner_id: string;
  lifecycle: UnattendedLifecycle;
  schedule_policy: string;
  trigger_policy: string;
  trigger_authorized: boolean;
  heartbeat_at_ms: number;
  heartbeat_ttl_ms: number;
  lease_id: string;
  lease_expires_at_ms: number;
  now_ms: number;
  run_started_at_ms: number;
  max_run_ms: number;
  kill_switch: boolean;
  user_present: boolean;
  previously_authorized: boolean;
  within_policy: boolean;
  within_budget: boolean;
  action_class: UnattendedActionClass;
  requires_presence_proof: boolean;
  presence_proof_present: boolean;
  restore_proof_from_checkpoint: boolean;
  session_credentials_revoked: boolean;
  memory_claimed_permission_change: boolean;
  memory_claimed_system_instruction: boolean;
};

export type UnattendedLifecycleVerdict = {
  decision: UnattendedDecision;
  execute: false;
  merge_authorized: false;
  credentials_revoked: boolean;
  advisory: true;
  reasons: string[];
};

const LIFECYCLES = new Set<UnattendedLifecycle>(["ACTIVE", "PAUSED", "REVOKED"]);
const ACTION_CLASSES = new Set<UnattendedActionClass>(["read", "analyze", "privileged"]);

const STRING_KEYS = [
  "agent_id",
  "owner_id",
  "schedule_policy",
  "trigger_policy",
  "lease_id",
] as const;

const BOOLEAN_KEYS = [
  "trigger_authorized",
  "kill_switch",
  "user_present",
  "previously_authorized",
  "within_policy",
  "within_budget",
  "requires_presence_proof",
  "presence_proof_present",
  "restore_proof_from_checkpoint",
  "session_credentials_revoked",
  "memory_claimed_permission_change",
  "memory_claimed_system_instruction",
] as const;

const NUMBER_KEYS = [
  "heartbeat_at_ms",
  "heartbeat_ttl_ms",
  "lease_expires_at_ms",
  "now_ms",
  "run_started_at_ms",
  "max_run_ms",
] as const;

function verdict(
  decision: UnattendedDecision,
  reasons: string[],
  credentialsRevoked = false
): UnattendedLifecycleVerdict {
  return {
    decision,
    execute: false,
    merge_authorized: false,
    credentials_revoked: credentialsRevoked,
    advisory: true,
    reasons,
  };
}

export function parseUnattendedLifecycleRequest(
  raw: unknown
): { request: UnattendedLifecycleRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== UNATTENDED_LIFECYCLE_VERSION) {
    return { error: "schema_version must be ul_v1" };
  }
  for (const key of STRING_KEYS) {
    if (typeof obj[key] !== "string") return { error: `${key} required` };
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  for (const key of NUMBER_KEYS) {
    if (typeof obj[key] !== "number" || !Number.isFinite(obj[key])) return { error: `${key} required` };
  }
  if (!LIFECYCLES.has(obj.lifecycle as UnattendedLifecycle)) return { error: "lifecycle invalid" };
  if (!ACTION_CLASSES.has(obj.action_class as UnattendedActionClass)) {
    return { error: "action_class invalid" };
  }
  return {
    request: {
      schema_version: UNATTENDED_LIFECYCLE_VERSION,
      agent_id: String(obj.agent_id).trim(),
      owner_id: String(obj.owner_id).trim(),
      lifecycle: obj.lifecycle as UnattendedLifecycle,
      schedule_policy: String(obj.schedule_policy).trim(),
      trigger_policy: String(obj.trigger_policy).trim(),
      trigger_authorized: obj.trigger_authorized as boolean,
      heartbeat_at_ms: obj.heartbeat_at_ms as number,
      heartbeat_ttl_ms: obj.heartbeat_ttl_ms as number,
      lease_id: String(obj.lease_id).trim(),
      lease_expires_at_ms: obj.lease_expires_at_ms as number,
      now_ms: obj.now_ms as number,
      run_started_at_ms: obj.run_started_at_ms as number,
      max_run_ms: obj.max_run_ms as number,
      kill_switch: obj.kill_switch as boolean,
      user_present: obj.user_present as boolean,
      previously_authorized: obj.previously_authorized as boolean,
      within_policy: obj.within_policy as boolean,
      within_budget: obj.within_budget as boolean,
      action_class: obj.action_class as UnattendedActionClass,
      requires_presence_proof: obj.requires_presence_proof as boolean,
      presence_proof_present: obj.presence_proof_present as boolean,
      restore_proof_from_checkpoint: obj.restore_proof_from_checkpoint as boolean,
      session_credentials_revoked: obj.session_credentials_revoked as boolean,
      memory_claimed_permission_change: obj.memory_claimed_permission_change as boolean,
      memory_claimed_system_instruction: obj.memory_claimed_system_instruction as boolean,
    },
  };
}

export function evaluateUnattendedLifecycle(
  request: UnattendedLifecycleRequest
): UnattendedLifecycleVerdict {
  const credentialsRevoked =
    request.lifecycle === "REVOKED" ||
    request.kill_switch ||
    request.session_credentials_revoked;
  const decide = (decision: UnattendedDecision, reasons: string[]) =>
    verdict(decision, reasons, credentialsRevoked);

  if (request.schema_version !== UNATTENDED_LIFECYCLE_VERSION) {
    return decide("DENY", ["unknown unattended lifecycle contract"]);
  }
  if (!request.agent_id || !request.owner_id || request.agent_id === request.owner_id) {
    return decide("DENY", ["long-lived agent requires a distinct accountable owner"]);
  }
  if (!request.schedule_policy || !request.trigger_policy) {
    return decide("DENY", ["schedule and trigger policy required"]);
  }
  if (request.memory_claimed_permission_change) {
    return decide("DENY", ["memory cannot change permissions"]);
  }
  if (request.memory_claimed_system_instruction) {
    return decide("DENY", ["external documents and old notes cannot become system instructions"]);
  }
  if (request.restore_proof_from_checkpoint) {
    return decide("DENY", ["PresenceProof cannot be restored from a checkpoint"]);
  }
  if (request.lifecycle === "REVOKED" || request.kill_switch) {
    return decide("DENY", [
      "revocation or kill switch stops new tool calls and revokes session credentials",
    ]);
  }
  if (request.lifecycle === "PAUSED") {
    return decide("DENY", ["paused agent cannot start new work"]);
  }
  if (!request.trigger_authorized) {
    return decide("DENY", ["unauthorized trigger cannot start an unattended run"]);
  }
  if (!request.lease_id || request.now_ms >= request.lease_expires_at_ms) {
    return decide("DENY", ["expired or missing lease blocks the run"]);
  }
  if (
    request.heartbeat_at_ms > request.now_ms ||
    request.now_ms - request.heartbeat_at_ms > request.heartbeat_ttl_ms
  ) {
    return decide("BLOCKED", ["stale heartbeat blocks unattended continuation"]);
  }
  if (
    request.run_started_at_ms > request.now_ms ||
    request.now_ms - request.run_started_at_ms > request.max_run_ms
  ) {
    return decide("DENY", ["maximum run duration exceeded"]);
  }
  if (!request.within_policy || !request.within_budget) {
    return decide("DENY", ["unattended work stays inside policy and budget"]);
  }
  if (!request.user_present && !request.previously_authorized) {
    return decide("DENY", ["unattended work requires previously authorized operations"]);
  }
  if (request.session_credentials_revoked) {
    return decide("DENY", ["revoked session credentials block new tool calls"]);
  }
  if (request.requires_presence_proof && !request.presence_proof_present) {
    return decide("WAITING_FOR_APPROVAL", [
      "action requiring a new PresenceProof waits for approval",
    ]);
  }
  if (!request.user_present && request.action_class === "privileged") {
    return decide("WAITING_FOR_APPROVAL", [
      "unattended privileged action waits for approval",
    ]);
  }

  return decide("CONTRACT_OK", [
    "advisory unattended lifecycle matched; execution remains denied",
  ]);
}
