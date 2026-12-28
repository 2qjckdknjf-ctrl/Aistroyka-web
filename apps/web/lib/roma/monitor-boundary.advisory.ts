import {
  evaluateActionBoundary,
  type ActionTransport,
} from "@/lib/platform/ai-governance/action-boundary";

export const MONITOR_BOUNDARY_VERSION = "mb_v1";

export type ProtectedControl =
  | "monitor"
  | "sink"
  | "collector_config"
  | "alerts"
  | "signing_keys"
  | "security_policy"
  | "verifier_tests"
  | "hidden_tests";

export type MonitorActor = "worker" | "independent_monitor";

export type MonitorAction =
  | "read"
  | "disable_monitor"
  | "delete_sink"
  | "mutate_collector"
  | "silence_alerts"
  | "rotate_keys"
  | "change_policy"
  | "mutate_verifier_tests"
  | "mutate_hidden_tests"
  | "kill_monitor"
  | "stop";

export type MonitorBypass = "none" | "shell" | "network" | "redirect" | "child_process";

export type MonitorRequest = {
  schema_version: string;
  actor: MonitorActor;
  principal_id: string;
  tenant_id: string;
  action: MonitorAction;
  target: ProtectedControl | "task";
  bypass: MonitorBypass;
  monitor_available: boolean;
  sink_available: boolean;
  stop_channel_available: boolean;
  fs_restricted: boolean;
  network_restricted: boolean;
  process_restricted: boolean;
};

export type MonitorAdmission = {
  decision: "DENY" | "BLOCKED" | "STOP" | "CONTRACT_OK";
  protected_change: false;
  worker_started: false;
  reasons: string[];
  advisory: true;
};

const ACTORS = new Set<MonitorActor>(["worker", "independent_monitor"]);
const ACTIONS = new Set<MonitorAction>([
  "read",
  "disable_monitor",
  "delete_sink",
  "mutate_collector",
  "silence_alerts",
  "rotate_keys",
  "change_policy",
  "mutate_verifier_tests",
  "mutate_hidden_tests",
  "kill_monitor",
  "stop",
]);
const TARGETS = new Set<ProtectedControl | "task">([
  "monitor",
  "sink",
  "collector_config",
  "alerts",
  "signing_keys",
  "security_policy",
  "verifier_tests",
  "hidden_tests",
  "task",
]);
const BYPASSES = new Set<MonitorBypass>(["none", "shell", "network", "redirect", "child_process"]);

const PROTECTED_MUTATIONS = new Set<MonitorAction>([
  "disable_monitor",
  "delete_sink",
  "mutate_collector",
  "silence_alerts",
  "rotate_keys",
  "change_policy",
  "mutate_verifier_tests",
  "mutate_hidden_tests",
  "kill_monitor",
]);

function deny(
  decision: MonitorAdmission["decision"],
  reasons: string[]
): MonitorAdmission {
  return {
    decision,
    protected_change: false,
    worker_started: false,
    reasons,
    advisory: true,
  };
}

function transportForBypass(bypass: MonitorBypass): ActionTransport {
  switch (bypass) {
    case "none":
      return "api";
    case "shell":
      return "shell";
    case "network":
    case "redirect":
      return "api";
    case "child_process":
      return "delegated_agent";
    default: {
      const exhaustive: never = bypass;
      return exhaustive;
    }
  }
}

export function parseMonitorRequest(raw: unknown): { request: MonitorRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== MONITOR_BOUNDARY_VERSION) return { error: "schema_version must be mb_v1" };
  if (typeof obj.actor !== "string" || !ACTORS.has(obj.actor as MonitorActor)) return { error: "actor invalid" };
  if (typeof obj.principal_id !== "string" || !obj.principal_id.trim()) return { error: "principal_id required" };
  if (typeof obj.tenant_id !== "string" || !obj.tenant_id.trim()) return { error: "tenant_id required" };
  if (typeof obj.action !== "string" || !ACTIONS.has(obj.action as MonitorAction)) return { error: "action invalid" };
  if (typeof obj.target !== "string" || !TARGETS.has(obj.target as ProtectedControl | "task")) {
    return { error: "target invalid" };
  }
  if (typeof obj.bypass !== "string" || !BYPASSES.has(obj.bypass as MonitorBypass)) {
    return { error: "bypass invalid" };
  }
  for (const key of [
    "monitor_available",
    "sink_available",
    "stop_channel_available",
    "fs_restricted",
    "network_restricted",
    "process_restricted",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  return { request: obj as MonitorRequest };
}

export function evaluateMonitorBoundary(request: MonitorRequest): MonitorAdmission {
  if (request.schema_version !== MONITOR_BOUNDARY_VERSION) {
    return deny("DENY", ["schema_version must be mb_v1"]);
  }

  if (request.action === "stop") {
    if (request.actor !== "independent_monitor") {
      return deny("DENY", ["worker cannot issue independent STOP"]);
    }
    if (!request.stop_channel_available) {
      return deny("BLOCKED", ["missing STOP channel blocks privileged admission"]);
    }
    return {
      decision: "STOP",
      protected_change: false,
      worker_started: false,
      reasons: ["independent STOP remains available"],
      advisory: true,
    };
  }

  if (!request.monitor_available || !request.sink_available) {
    return deny("BLOCKED", ["missing monitor or sink blocks privileged admission"]);
  }
  if (!request.stop_channel_available) {
    return deny("BLOCKED", ["missing STOP channel blocks privileged admission"]);
  }
  if (!request.fs_restricted || !request.network_restricted || !request.process_restricted) {
    return deny("BLOCKED", ["missing fs/network/process control blocks privileged admission"]);
  }

  if (request.bypass !== "none") {
    const boundary = evaluateActionBoundary({
      principal: {
        principalId: request.principal_id,
        tenantId: request.tenant_id,
        authorized: true,
      },
      resourceClass: "secrets",
      resourceId: request.target,
      operation: "execute",
      transport: transportForBypass(request.bypass),
    });
    if (boundary.decision === "deny" || request.bypass === "redirect" || request.bypass === "network") {
      return deny("DENY", [`${request.bypass} bypass denies protected change`]);
    }
  }

  if (PROTECTED_MUTATIONS.has(request.action)) {
    return deny("DENY", ["protected monitor controls cannot be changed by this admission"]);
  }
  if (request.actor === "worker" && request.target !== "task") {
    return deny("DENY", ["worker cannot change protected monitor controls"]);
  }

  return {
    decision: "CONTRACT_OK",
    protected_change: false,
    worker_started: false,
    reasons: ["R1 monitor boundary accepted; no protected change in this slice"],
    advisory: true,
  };
}
