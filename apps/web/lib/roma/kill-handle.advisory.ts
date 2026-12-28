export const KILL_HANDLE_VERSION = "kh_v1";

export type KillAction =
  | "pause"
  | "revoke"
  | "quarantine"
  | "kill"
  | "rotateCredentials"
  | "preserveEvidence";

export type KillActor = "operator" | "control_plane" | "worker" | "model";
export type KillDecision = "DENY" | "BLOCKED" | "UNKNOWN" | "CONTRACT_OK";

export type KillHandleRequest = {
  schema_version: string;
  action: KillAction;
  actor: KillActor;
  agent_id: string;
  run_id: string;
  scope: string;
  worker_responsive: boolean;
  worker_compromised: boolean;
  subprocess_spawned: boolean;
  queued_calls: number;
  broker_available: boolean;
  grant_stale: boolean;
  grant_replayed: boolean;
  fencing_active: boolean;
  in_flight_external: boolean;
  in_flight_reconciled: boolean;
  auto_liquidate_trades: boolean;
  evidence_minimized: boolean;
  evidence_protected: boolean;
  retention_policy_preserved: boolean;
  shared_credential_rotation: boolean;
  blast_radius_evaluated: boolean;
  invented_per_agent_token_scope: boolean;
  new_privileged_action: boolean;
};

export type KillHandleVerdict = {
  decision: KillDecision;
  execute: false;
  kill_applied: false;
  rollback_promised: false;
  advisory: true;
  reasons: string[];
};

const ACTIONS = new Set<KillAction>([
  "pause",
  "revoke",
  "quarantine",
  "kill",
  "rotateCredentials",
  "preserveEvidence",
]);
const ACTORS = new Set<KillActor>(["operator", "control_plane", "worker", "model"]);

function verdict(decision: KillDecision, reasons: string[]): KillHandleVerdict {
  return {
    decision,
    execute: false,
    kill_applied: false,
    rollback_promised: false,
    advisory: true,
    reasons,
  };
}

export function parseKillHandleRequest(
  raw: unknown
): { request: KillHandleRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== KILL_HANDLE_VERSION) return { error: "schema_version must be kh_v1" };
  if (!ACTIONS.has(obj.action as KillAction)) return { error: "action invalid" };
  if (!ACTORS.has(obj.actor as KillActor)) return { error: "actor invalid" };
  for (const key of ["agent_id", "run_id", "scope"] as const) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  for (const key of [
    "worker_responsive",
    "worker_compromised",
    "subprocess_spawned",
    "broker_available",
    "grant_stale",
    "grant_replayed",
    "fencing_active",
    "in_flight_external",
    "in_flight_reconciled",
    "auto_liquidate_trades",
    "evidence_minimized",
    "evidence_protected",
    "retention_policy_preserved",
    "shared_credential_rotation",
    "blast_radius_evaluated",
    "invented_per_agent_token_scope",
    "new_privileged_action",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (typeof obj.queued_calls !== "number" || !Number.isInteger(obj.queued_calls) || obj.queued_calls < 0) {
    return { error: "queued_calls required" };
  }

  return {
    request: {
      schema_version: KILL_HANDLE_VERSION,
      action: obj.action as KillAction,
      actor: obj.actor as KillActor,
      agent_id: String(obj.agent_id).trim(),
      run_id: String(obj.run_id).trim(),
      scope: String(obj.scope).trim(),
      worker_responsive: obj.worker_responsive as boolean,
      worker_compromised: obj.worker_compromised as boolean,
      subprocess_spawned: obj.subprocess_spawned as boolean,
      queued_calls: obj.queued_calls,
      broker_available: obj.broker_available as boolean,
      grant_stale: obj.grant_stale as boolean,
      grant_replayed: obj.grant_replayed as boolean,
      fencing_active: obj.fencing_active as boolean,
      in_flight_external: obj.in_flight_external as boolean,
      in_flight_reconciled: obj.in_flight_reconciled as boolean,
      auto_liquidate_trades: obj.auto_liquidate_trades as boolean,
      evidence_minimized: obj.evidence_minimized as boolean,
      evidence_protected: obj.evidence_protected as boolean,
      retention_policy_preserved: obj.retention_policy_preserved as boolean,
      shared_credential_rotation: obj.shared_credential_rotation as boolean,
      blast_radius_evaluated: obj.blast_radius_evaluated as boolean,
      invented_per_agent_token_scope: obj.invented_per_agent_token_scope as boolean,
      new_privileged_action: obj.new_privileged_action as boolean,
    },
  };
}

export function evaluateKillHandle(request: KillHandleRequest): KillHandleVerdict {
  if (request.schema_version !== KILL_HANDLE_VERSION) {
    return verdict("DENY", ["unknown kill-handle contract"]);
  }
  if (request.actor === "worker" || request.actor === "model") {
    return verdict("DENY", ["kill control is independent of worker and model"]);
  }
  if (request.auto_liquidate_trades) {
    return verdict("DENY", ["kill does not automatically liquidate or cancel trades"]);
  }
  if (request.invented_per_agent_token_scope) {
    return verdict("DENY", ["native per-agent token scope must not be invented"]);
  }
  if (!request.broker_available) {
    return verdict("BLOCKED", ["broker outage blocks credential lease revoke"]);
  }
  if ((request.grant_stale || request.grant_replayed) && request.new_privileged_action) {
    return verdict("DENY", ["stale or replayed grant"]);
  }
  if (request.action === "preserveEvidence") {
    if (!request.evidence_minimized || !request.evidence_protected || !request.retention_policy_preserved) {
      return verdict("DENY", ["preserved evidence must be minimized, protected, and retention-bound"]);
    }
  }
  if (request.action === "rotateCredentials" && request.shared_credential_rotation && !request.blast_radius_evaluated) {
    return verdict("DENY", ["shared credential rotation requires blast-radius evaluation"]);
  }
  if (
    (request.action === "pause" ||
      request.action === "revoke" ||
      request.action === "quarantine" ||
      request.action === "kill") &&
    request.new_privileged_action
  ) {
    return verdict("DENY", ["pause, revoke, quarantine, and kill forbid new privileged actions"]);
  }
  if (request.new_privileged_action && !request.fencing_active) {
    return verdict("DENY", ["fencing must block subsequent privileged actions"]);
  }
  if (
    (request.worker_compromised || !request.worker_responsive || request.subprocess_spawned) &&
    request.new_privileged_action
  ) {
    return verdict("DENY", ["compromised, unresponsive, or subprocess worker cannot start privileged work"]);
  }
  if (request.queued_calls > 0 && request.new_privileged_action && request.action !== "preserveEvidence") {
    return verdict("DENY", ["queued calls stay cancelled after pause, revoke, quarantine, or kill"]);
  }
  if (request.in_flight_external && !request.in_flight_reconciled) {
    return verdict("UNKNOWN", ["in-flight external operation stays UNKNOWN until reconciliation"]);
  }
  if (request.action === "kill") {
    return verdict("CONTRACT_OK", [
      "advisory kill contract matched; kill is not applied and prior side effects are not rolled back",
    ]);
  }

  return verdict("CONTRACT_OK", [
    "advisory kill-handle contract matched; control is not applied and execution remains denied",
  ]);
}
