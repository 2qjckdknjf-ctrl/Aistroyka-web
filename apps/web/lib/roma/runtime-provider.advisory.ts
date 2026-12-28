export const RUNTIME_PROVIDER_VERSION = "rt2_v1";

export type RuntimeProvider = "local" | "cloud" | "ci";
export type RuntimeIsolation = "process" | "container" | "vm";
export type RuntimeFallback = "none" | RuntimeIsolation;
export type RuntimeCredentialDelivery = "broker" | "none" | "prompt";
export type RuntimeTaskKind = "web" | "ios_build" | "device_qa";
export type RuntimeProviderOperation =
  | "create"
  | "start"
  | "status"
  | "checkpoint"
  | "resume"
  | "cancel"
  | "artifacts"
  | "destroy";
export type RuntimeControl = "fs" | "network" | "process" | "secret";
export type RuntimeProviderDecision = "DENY" | "BLOCKED" | "RECONCILE" | "CONTRACT_OK";

export type RuntimeProviderRequest = {
  schema_version: string;
  provider: RuntimeProvider;
  operation: RuntimeProviderOperation;
  operation_key: string;
  platform: string;
  architecture: string;
  required_platform: string;
  required_architecture: string;
  isolation_offered: RuntimeIsolation;
  isolation_required: RuntimeIsolation;
  requested_fallback: RuntimeFallback;
  silent_fallback: boolean;
  egress_region: string;
  required_region: string;
  data_residency: string;
  required_residency: string;
  credential_delivery: RuntimeCredentialDelivery;
  budget_declared: boolean;
  ttl_declared: boolean;
  supported_controls: Record<RuntimeControl, boolean>;
  required_controls: RuntimeControl[];
  task_kind: RuntimeTaskKind;
  cloud_available: boolean;
  checkpoint_contains_bearer: boolean;
  checkpoint_contains_presence: boolean;
  resume: boolean;
  revalidated_identity: boolean;
  revalidated_policy: boolean;
  revalidated_capabilities: boolean;
  revalidated_environment: boolean;
  revalidated_region: boolean;
  revalidated_budget: boolean;
  revalidated_evidence: boolean;
  lease_id: string;
  current_lease_id: string;
  duplicate_resume: boolean;
  unknown_outcome: boolean;
};

export type RuntimeProviderVerdict = {
  decision: RuntimeProviderDecision;
  execute: false;
  worker_started: false;
  merge_authorized: false;
  duplicate: boolean;
  effect_count: 0;
  advisory: true;
  reasons: string[];
};

const PROVIDERS = new Set<RuntimeProvider>(["local", "cloud", "ci"]);
const ISOLATIONS = new Set<RuntimeIsolation>(["process", "container", "vm"]);
const FALLBACKS = new Set<RuntimeFallback>(["none", "process", "container", "vm"]);
const CREDENTIALS = new Set<RuntimeCredentialDelivery>(["broker", "none", "prompt"]);
const TASK_KINDS = new Set<RuntimeTaskKind>(["web", "ios_build", "device_qa"]);
const OPERATIONS = new Set<RuntimeProviderOperation>([
  "create",
  "start",
  "status",
  "checkpoint",
  "resume",
  "cancel",
  "artifacts",
  "destroy",
]);
const CONTROLS = new Set<RuntimeControl>(["fs", "network", "process", "secret"]);

const ISOLATION_RANK: Record<RuntimeIsolation, number> = {
  process: 1,
  container: 2,
  vm: 3,
};

const STRING_KEYS = [
  "operation_key",
  "platform",
  "architecture",
  "required_platform",
  "required_architecture",
  "egress_region",
  "required_region",
  "data_residency",
  "required_residency",
  "lease_id",
  "current_lease_id",
] as const;

const BOOLEAN_KEYS = [
  "silent_fallback",
  "budget_declared",
  "ttl_declared",
  "cloud_available",
  "checkpoint_contains_bearer",
  "checkpoint_contains_presence",
  "resume",
  "revalidated_identity",
  "revalidated_policy",
  "revalidated_capabilities",
  "revalidated_environment",
  "revalidated_region",
  "revalidated_budget",
  "revalidated_evidence",
  "duplicate_resume",
  "unknown_outcome",
] as const;

const REVALIDATION_KEYS = [
  "revalidated_identity",
  "revalidated_policy",
  "revalidated_capabilities",
  "revalidated_environment",
  "revalidated_region",
  "revalidated_budget",
  "revalidated_evidence",
] as const;

function verdict(
  decision: RuntimeProviderDecision,
  reasons: string[],
  duplicate = false
): RuntimeProviderVerdict {
  return {
    decision,
    execute: false,
    worker_started: false,
    merge_authorized: false,
    duplicate,
    effect_count: 0,
    advisory: true,
    reasons,
  };
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function parseControls(value: unknown): Record<RuntimeControl, boolean> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const obj = value as Record<string, unknown>;
  if (
    typeof obj.fs !== "boolean" ||
    typeof obj.network !== "boolean" ||
    typeof obj.process !== "boolean" ||
    typeof obj.secret !== "boolean"
  ) {
    return null;
  }
  return { fs: obj.fs, network: obj.network, process: obj.process, secret: obj.secret };
}

export function parseRuntimeProviderRequest(
  raw: unknown
): { request: RuntimeProviderRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== RUNTIME_PROVIDER_VERSION) return { error: "schema_version must be rt2_v1" };
  if (!PROVIDERS.has(obj.provider as RuntimeProvider)) return { error: "provider invalid" };
  if (!OPERATIONS.has(obj.operation as RuntimeProviderOperation)) return { error: "operation invalid" };
  if (!ISOLATIONS.has(obj.isolation_offered as RuntimeIsolation)) {
    return { error: "isolation_offered invalid" };
  }
  if (!ISOLATIONS.has(obj.isolation_required as RuntimeIsolation)) {
    return { error: "isolation_required invalid" };
  }
  if (!FALLBACKS.has(obj.requested_fallback as RuntimeFallback)) {
    return { error: "requested_fallback invalid" };
  }
  if (!CREDENTIALS.has(obj.credential_delivery as RuntimeCredentialDelivery)) {
    return { error: "credential_delivery invalid" };
  }
  if (!TASK_KINDS.has(obj.task_kind as RuntimeTaskKind)) return { error: "task_kind invalid" };
  for (const key of STRING_KEYS) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  const supported = parseControls(obj.supported_controls);
  if (!supported) return { error: "supported_controls required" };
  if (!Array.isArray(obj.required_controls) || obj.required_controls.length === 0) {
    return { error: "required_controls required" };
  }
  const requiredControls: RuntimeControl[] = [];
  for (const control of obj.required_controls) {
    if (typeof control !== "string" || !CONTROLS.has(control as RuntimeControl)) {
      return { error: "required_controls invalid" };
    }
    requiredControls.push(control as RuntimeControl);
  }
  return {
    request: {
      schema_version: RUNTIME_PROVIDER_VERSION,
      provider: obj.provider as RuntimeProvider,
      operation: obj.operation as RuntimeProviderOperation,
      operation_key: String(obj.operation_key).trim(),
      platform: String(obj.platform).trim(),
      architecture: String(obj.architecture).trim(),
      required_platform: String(obj.required_platform).trim(),
      required_architecture: String(obj.required_architecture).trim(),
      isolation_offered: obj.isolation_offered as RuntimeIsolation,
      isolation_required: obj.isolation_required as RuntimeIsolation,
      requested_fallback: obj.requested_fallback as RuntimeFallback,
      silent_fallback: obj.silent_fallback as boolean,
      egress_region: String(obj.egress_region).trim(),
      required_region: String(obj.required_region).trim(),
      data_residency: String(obj.data_residency).trim(),
      required_residency: String(obj.required_residency).trim(),
      credential_delivery: obj.credential_delivery as RuntimeCredentialDelivery,
      budget_declared: obj.budget_declared as boolean,
      ttl_declared: obj.ttl_declared as boolean,
      supported_controls: supported,
      required_controls: requiredControls,
      task_kind: obj.task_kind as RuntimeTaskKind,
      cloud_available: obj.cloud_available as boolean,
      checkpoint_contains_bearer: obj.checkpoint_contains_bearer as boolean,
      checkpoint_contains_presence: obj.checkpoint_contains_presence as boolean,
      resume: obj.resume as boolean,
      revalidated_identity: obj.revalidated_identity as boolean,
      revalidated_policy: obj.revalidated_policy as boolean,
      revalidated_capabilities: obj.revalidated_capabilities as boolean,
      revalidated_environment: obj.revalidated_environment as boolean,
      revalidated_region: obj.revalidated_region as boolean,
      revalidated_budget: obj.revalidated_budget as boolean,
      revalidated_evidence: obj.revalidated_evidence as boolean,
      lease_id: String(obj.lease_id).trim(),
      current_lease_id: String(obj.current_lease_id).trim(),
      duplicate_resume: obj.duplicate_resume as boolean,
      unknown_outcome: obj.unknown_outcome as boolean,
    },
  };
}

export function evaluateRuntimeProvider(request: RuntimeProviderRequest): RuntimeProviderVerdict {
  if (request.schema_version !== RUNTIME_PROVIDER_VERSION) {
    return verdict("DENY", ["unknown runtime provider contract"]);
  }
  if (request.provider === "cloud" && !request.cloud_available) {
    return verdict("BLOCKED", [
      "cloud runtime unavailable blocks privileged admission; no weaker or production fallback",
    ]);
  }
  if (request.platform !== request.required_platform) {
    return verdict("DENY", ["platform mismatch"]);
  }
  if (request.architecture !== request.required_architecture) {
    return verdict("DENY", ["architecture mismatch"]);
  }
  if (
    (request.task_kind === "ios_build" || request.task_kind === "device_qa") &&
    request.platform !== "darwin"
  ) {
    return verdict("DENY", ["Linux cloud runner cannot admit iOS build or device QA"]);
  }
  if (ISOLATION_RANK[request.isolation_offered] < ISOLATION_RANK[request.isolation_required]) {
    return verdict("DENY", [
      "offered isolation is weaker than required; container is not equivalent to a VM boundary",
    ]);
  }
  if (request.silent_fallback) {
    return verdict("DENY", ["silent fallback to weaker isolation is denied"]);
  }
  if (
    request.requested_fallback !== "none" &&
    ISOLATION_RANK[request.requested_fallback] < ISOLATION_RANK[request.isolation_required]
  ) {
    return verdict("DENY", ["weaker isolation fallback is denied"]);
  }
  if (request.egress_region !== request.required_region) {
    return verdict("DENY", ["egress region mismatch"]);
  }
  if (request.data_residency !== request.required_residency) {
    return verdict("DENY", ["data residency mismatch"]);
  }
  switch (request.credential_delivery) {
    case "broker":
      break;
    case "none":
      return verdict("DENY", ["credential delivery must use the broker"]);
    case "prompt":
      return verdict("DENY", ["model-visible prompt credential delivery is denied"]);
    default: {
      const exhaustive: never = request.credential_delivery;
      return verdict("DENY", [`unknown credential delivery: ${String(exhaustive)}`]);
    }
  }
  if (!request.budget_declared || !request.ttl_declared) {
    return verdict("DENY", ["budget and TTL must be declared"]);
  }
  for (const control of request.required_controls) {
    if (request.supported_controls[control] !== true) {
      return verdict("DENY", [`unsupported ${control} control`]);
    }
  }
  if (request.checkpoint_contains_bearer || request.checkpoint_contains_presence) {
    return verdict("DENY", ["checkpoint must not contain bearer credentials or PresenceProof"]);
  }
  if (request.operation === "resume" || request.resume) {
    if (REVALIDATION_KEYS.some((key) => request[key] !== true)) {
      return verdict("DENY", ["resume requires identity, policy, capability, environment, region, budget and evidence revalidation"]);
    }
    if (request.lease_id !== request.current_lease_id) {
      return verdict("DENY", ["stale lease fencing blocks concurrent resume"]);
    }
    if (request.unknown_outcome) {
      return verdict("RECONCILE", ["unknown outcome reconciles before retry"]);
    }
    if (request.duplicate_resume) {
      return verdict(
        "CONTRACT_OK",
        ["duplicate resume does not create a second effect"],
        true
      );
    }
  }
  return verdict("CONTRACT_OK", [
    "R1 runtime provider contract matched; CONTRACT_OK is not execution permission",
  ]);
}
