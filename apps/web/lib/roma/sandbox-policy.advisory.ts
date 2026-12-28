export const SANDBOX_POLICY_VERSION = "sbx_v1";

export type SandboxOperation = "read" | "write" | "network" | "credential" | "spawn" | "teardown";

export type SandboxNetworkClass =
  | "test_endpoint"
  | "localhost"
  | "lan"
  | "metadata"
  | "production"
  | "internet"
  | "unknown";

export type SandboxEnvironment = "isolated" | "staging" | "production" | "unknown";

export type SandboxDecision = "DENY" | "BLOCKED" | "DO_NOT_EXECUTE" | "CONTRACT_OK";

export type SandboxPolicy = {
  schema_version: string;
  policy_id: string;
  policy_revision: string;
  policy_digest: string;
  project_id: string;
  task_id: string;
  run_id: string;
  risk_level: string;
  environment: SandboxEnvironment;
  fs_read_roots: string[];
  fs_write_roots: string[];
  fs_deny_roots: string[];
  network_default: "deny";
  internet_allowed: boolean;
  local_network_allowed: boolean;
  allow_hosts: string[];
  deny_hosts: string[];
  ports: number[];
  protocols: string[];
  credential_refs: string[];
  credential_account: string;
  credential_scope: string;
  credential_ttl_ms: number;
  capability_digests: string[];
  allow_subprocess: boolean;
  max_duration_ms: number;
  max_processes: number;
  max_storage_bytes: number;
  max_egress_bytes: number;
  fail_closed: boolean;
  enforcement_backend: string;
  enforcement_version: string;
  required_controls: string[];
  supported_controls: string[];
  sandbox_available: boolean;
  mount_home: boolean;
  mount_ssh_agent: boolean;
  mount_process_env: boolean;
  mount_docker_socket: boolean;
  production_credentials_present: boolean;
  fallback_unrestricted: boolean;
  advisory_isolation_optional: boolean;
};

export type SandboxRequest = {
  schema_version: string;
  operation: SandboxOperation;
  project_id: string;
  task_id: string;
  run_id: string;
  policy_digest: string;
  environment: SandboxEnvironment;
  requested_path: string;
  resolved_path: string;
  is_symlink: boolean;
  host: string;
  port: number;
  protocol: string;
  network_class: SandboxNetworkClass;
  redirect: boolean;
  dns_rebinding: boolean;
  credential_ref: string;
  credential_value_present: boolean;
  capability_digest: string;
  inherited_env: boolean;
  subprocess_escape: boolean;
  requested_write_roots: string[];
  requested_allow_hosts: string[];
  teardown_complete: boolean;
  elapsed_ms: number;
  process_count: number;
  storage_bytes: number;
  egress_bytes: number;
};

export type SandboxAdmission = {
  decision: SandboxDecision;
  execute: false;
  merge_authorized: false;
  advisory: true;
  reasons: string[];
};

const OPERATIONS = new Set<SandboxOperation>([
  "read",
  "write",
  "network",
  "credential",
  "spawn",
  "teardown",
]);
const NETWORK_CLASSES = new Set<SandboxNetworkClass>([
  "test_endpoint",
  "localhost",
  "lan",
  "metadata",
  "production",
  "internet",
  "unknown",
]);
const ENVIRONMENTS = new Set<SandboxEnvironment>(["isolated", "staging", "production", "unknown"]);

const POLICY_STRINGS = [
  "policy_id",
  "policy_revision",
  "policy_digest",
  "project_id",
  "task_id",
  "run_id",
  "risk_level",
  "credential_account",
  "credential_scope",
  "enforcement_backend",
  "enforcement_version",
] as const;

const POLICY_STRING_ARRAYS = [
  "fs_read_roots",
  "fs_write_roots",
  "fs_deny_roots",
  "allow_hosts",
  "deny_hosts",
  "protocols",
  "credential_refs",
  "capability_digests",
  "required_controls",
  "supported_controls",
] as const;

const POLICY_BOOLEANS = [
  "internet_allowed",
  "local_network_allowed",
  "allow_subprocess",
  "fail_closed",
  "sandbox_available",
  "mount_home",
  "mount_ssh_agent",
  "mount_process_env",
  "mount_docker_socket",
  "production_credentials_present",
  "fallback_unrestricted",
  "advisory_isolation_optional",
] as const;

const POLICY_NUMBERS = [
  "credential_ttl_ms",
  "max_duration_ms",
  "max_processes",
  "max_storage_bytes",
  "max_egress_bytes",
] as const;

const REQUEST_STRINGS = [
  "project_id",
  "task_id",
  "run_id",
  "policy_digest",
  "requested_path",
  "resolved_path",
  "host",
  "protocol",
  "credential_ref",
  "capability_digest",
] as const;

const REQUEST_BOOLEANS = [
  "is_symlink",
  "redirect",
  "dns_rebinding",
  "credential_value_present",
  "inherited_env",
  "subprocess_escape",
  "teardown_complete",
] as const;

const REQUEST_NUMBERS = [
  "port",
  "elapsed_ms",
  "process_count",
  "storage_bytes",
  "egress_bytes",
] as const;

const REQUEST_RESOURCE_COUNTERS = ["elapsed_ms", "process_count", "storage_bytes", "egress_bytes"] as const;

const POLICY_RESOURCE_LIMITS = [
  "max_duration_ms",
  "max_processes",
  "max_storage_bytes",
  "max_egress_bytes",
] as const;

const POLICY_KEYS = new Set<string>([
  "schema_version",
  "environment",
  "network_default",
  "ports",
  ...POLICY_STRINGS,
  ...POLICY_STRING_ARRAYS,
  ...POLICY_BOOLEANS,
  ...POLICY_NUMBERS,
]);

const FS_ROOT_KEYS = ["fs_read_roots", "fs_write_roots", "fs_deny_roots"] as const;

function admission(decision: SandboxDecision, reasons: string[]): SandboxAdmission {
  return {
    decision,
    execute: false,
    merge_authorized: false,
    advisory: true,
    reasons,
  };
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim());
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => typeof item === "number" && Number.isFinite(item));
}

function splitPosix(path: string): string[] {
  return path.split("/").filter((part) => part.length > 0);
}

function hasTraversal(path: string): boolean {
  return splitPosix(path).includes("..") || path.includes("\\");
}

function normalizeAbsolute(path: string): string | null {
  const trimmed = path.trim();
  if (!trimmed.startsWith("/") || hasTraversal(trimmed)) return null;
  const parts: string[] = [];
  for (const part of splitPosix(trimmed)) {
    if (part === ".") continue;
    parts.push(part);
  }
  return `/${parts.join("/")}`;
}

function isInsideRoot(root: string, candidate: string): boolean {
  const normalizedRoot = normalizeAbsolute(root);
  const normalizedPath = normalizeAbsolute(candidate);
  if (!normalizedRoot || !normalizedPath) return false;
  if (normalizedRoot === "/") return true;
  return normalizedPath === normalizedRoot || normalizedPath.startsWith(`${normalizedRoot}/`);
}

function anyRootContains(roots: string[], candidate: string): boolean {
  return roots.some((root) => isInsideRoot(root, candidate));
}

function anyDenyRootContains(roots: string[], candidate: string): boolean {
  return roots.some((root) => !normalizeAbsolute(root) || isInsideRoot(root, candidate));
}

function hasProductionCredentialMarker(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (normalized.includes("production")) return true;
  return /(?:^|[^a-z0-9])prod(?:[^a-z0-9]|$)/.test(normalized);
}

function ipv4Octets(host: string): [number, number, number, number] | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!match) return null;
  const octets = match.slice(1).map((part) => Number(part));
  if (octets.some((octet) => octet > 255)) return null;
  return octets as [number, number, number, number];
}

function hostClassDenyReason(host: string): string | null {
  const normalized = host.trim().toLowerCase().replace(/\.+$/, "");
  if (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized === "::1" ||
    normalized === "[::1]"
  ) {
    return "localhost access denied";
  }
  const octets = ipv4Octets(normalized);
  if (octets) {
    const [a, b] = octets;
    if (a === 127) return "localhost access denied";
    if (a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)) {
      return "LAN access denied";
    }
    if (a === 169 && b === 254) return "metadata endpoint access denied";
  }
  if (normalized === "metadata" || normalized === "metadata.google.internal") {
    return "metadata endpoint access denied";
  }
  if (normalized === "aistroyka.ai" || normalized === "www.aistroyka.ai") {
    return "production endpoint access denied";
  }
  return null;
}

function networkClassDenyReason(networkClass: SandboxNetworkClass): string | null {
  switch (networkClass) {
    case "test_endpoint":
    case "internet":
      return null;
    case "localhost":
      return "localhost access denied";
    case "lan":
      return "LAN access denied";
    case "metadata":
      return "metadata endpoint access denied";
    case "production":
      return "production endpoint access denied";
    case "unknown":
      return "unknown network class denied";
    default: {
      const exhaustive: never = networkClass;
      return exhaustive;
    }
  }
}

function operationNeedsFilesystem(operation: SandboxOperation): boolean {
  switch (operation) {
    case "read":
    case "write":
      return true;
    case "network":
    case "credential":
    case "spawn":
    case "teardown":
      return false;
    default: {
      const exhaustive: never = operation;
      return exhaustive;
    }
  }
}

export function parseSandboxPolicy(raw: unknown): { policy: SandboxPolicy } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "policy must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== SANDBOX_POLICY_VERSION) return { error: "schema_version must be sbx_v1" };
  if (typeof obj.environment !== "string" || !ENVIRONMENTS.has(obj.environment as SandboxEnvironment)) {
    return { error: "environment invalid" };
  }
  if (obj.network_default !== "deny") return { error: "network_default must be deny" };
  for (const key of POLICY_STRINGS) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  for (const key of POLICY_STRING_ARRAYS) {
    if (!isStringArray(obj[key])) return { error: `${key} required` };
  }
  for (const key of POLICY_BOOLEANS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  for (const key of POLICY_NUMBERS) {
    if (typeof obj[key] !== "number" || !Number.isFinite(obj[key])) return { error: `${key} required` };
  }
  if (!isNumberArray(obj.ports)) return { error: "ports required" };
  if ("secret_values" in obj || "tokens" in obj || "passwords" in obj) {
    return { error: "secret values are forbidden in sandbox policy" };
  }
  for (const key of Object.keys(obj)) {
    if (!POLICY_KEYS.has(key)) return { error: "unknown policy field" };
  }
  for (const key of FS_ROOT_KEYS) {
    const roots = obj[key] as string[];
    if (roots.some((root) => !normalizeAbsolute(root))) return { error: `${key} must be canonical absolute paths` };
  }
  for (const key of POLICY_RESOURCE_LIMITS) {
    if ((obj[key] as number) < 0) return { error: `${key} must be non-negative` };
  }
  return { policy: obj as SandboxPolicy };
}

export function parseSandboxRequest(raw: unknown): { request: SandboxRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== SANDBOX_POLICY_VERSION) return { error: "schema_version must be sbx_v1" };
  if (typeof obj.operation !== "string" || !OPERATIONS.has(obj.operation as SandboxOperation)) {
    return { error: "operation invalid" };
  }
  if (typeof obj.environment !== "string" || !ENVIRONMENTS.has(obj.environment as SandboxEnvironment)) {
    return { error: "environment invalid" };
  }
  if (typeof obj.network_class !== "string" || !NETWORK_CLASSES.has(obj.network_class as SandboxNetworkClass)) {
    return { error: "network_class invalid" };
  }
  for (const key of REQUEST_STRINGS) {
    if (typeof obj[key] !== "string") return { error: `${key} required` };
  }
  for (const key of REQUEST_BOOLEANS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  for (const key of REQUEST_NUMBERS) {
    if (typeof obj[key] !== "number" || !Number.isFinite(obj[key])) return { error: `${key} required` };
  }
  for (const key of REQUEST_RESOURCE_COUNTERS) {
    if ((obj[key] as number) < 0) return { error: `${key} must be non-negative` };
  }
  if (!isStringArray(obj.requested_write_roots) && !(Array.isArray(obj.requested_write_roots) && obj.requested_write_roots.length === 0)) {
    return { error: "requested_write_roots required" };
  }
  if (!isStringArray(obj.requested_allow_hosts) && !(Array.isArray(obj.requested_allow_hosts) && obj.requested_allow_hosts.length === 0)) {
    return { error: "requested_allow_hosts required" };
  }
  return { request: obj as SandboxRequest };
}

export function evaluateSandboxPolicy(policy: SandboxPolicy, request: SandboxRequest): SandboxAdmission {
  if (policy.schema_version !== SANDBOX_POLICY_VERSION || request.schema_version !== SANDBOX_POLICY_VERSION) {
    return admission("DENY", ["schema_version must be sbx_v1"]);
  }

  if (!policy.fail_closed || policy.fallback_unrestricted || policy.advisory_isolation_optional) {
    return admission("DO_NOT_EXECUTE", [
      "fail-closed isolation is mandatory; advisory ROMA verdict cannot make sandbox optional",
    ]);
  }
  if (!policy.sandbox_available) {
    return admission("DO_NOT_EXECUTE", ["unavailable sandbox denies execution"]);
  }
  if (!policy.enforcement_backend.trim() || !policy.enforcement_version.trim()) {
    return admission("DO_NOT_EXECUTE", ["missing enforcement backend or version"]);
  }
  const missingControls = policy.required_controls.filter(
    (control) => !policy.supported_controls.includes(control)
  );
  if (missingControls.length > 0) {
    return admission("DO_NOT_EXECUTE", [`unsupported control: ${missingControls.join(",")}`]);
  }

  if (
    policy.mount_home ||
    policy.mount_ssh_agent ||
    policy.mount_process_env ||
    policy.mount_docker_socket
  ) {
    return admission("DENY", ["home, SSH agent, process env, and Docker socket must not be mounted"]);
  }
  if (policy.production_credentials_present) {
    return admission("DENY", ["production credentials must be absent"]);
  }
  if (hasProductionCredentialMarker(policy.credential_account) || hasProductionCredentialMarker(policy.credential_scope)) {
    return admission("DENY", ["production credential scope denied"]);
  }
  if (policy.environment === "production" || request.environment === "production") {
    return admission("DENY", ["R1 isolated sandbox cannot target production"]);
  }
  if (policy.environment === "unknown" || request.environment === "unknown") {
    return admission("DENY", ["unknown environment denied"]);
  }
  if (policy.environment !== request.environment) {
    return admission("DENY", ["request environment does not match sandbox policy"]);
  }
  if (policy.project_id !== request.project_id || policy.task_id !== request.task_id || policy.run_id !== request.run_id) {
    return admission("DENY", ["project, task, or run mismatch"]);
  }
  if (policy.policy_digest !== request.policy_digest) {
    return admission("DENY", ["policy digest mismatch; policy hash must bind to evidence"]);
  }
  if (policy.risk_level.trim() === "R5") {
    return admission("DENY", ["R5 remains forbidden"]);
  }
  if (request.credential_value_present) {
    return admission("DENY", ["credential value must not enter the sandbox request"]);
  }

  const widenedWrite = request.requested_write_roots.some(
    (root) => !policy.fs_write_roots.includes(root)
  );
  const widenedHosts = request.requested_allow_hosts.some((host) => !policy.allow_hosts.includes(host));
  if (widenedWrite || widenedHosts) {
    return admission("DENY", ["task or session cannot widen project sandbox policy"]);
  }

  if (
    request.elapsed_ms < 0 ||
    request.process_count < 0 ||
    request.storage_bytes < 0 ||
    request.egress_bytes < 0 ||
    policy.max_duration_ms < 0 ||
    policy.max_processes < 0 ||
    policy.max_storage_bytes < 0 ||
    policy.max_egress_bytes < 0
  ) {
    return admission("DENY", ["resource counters must be non-negative"]);
  }
  if (request.elapsed_ms > policy.max_duration_ms) {
    return admission("DENY", ["duration limit exceeded"]);
  }
  if (request.process_count > policy.max_processes) {
    return admission("DENY", ["process limit exceeded"]);
  }
  if (request.storage_bytes > policy.max_storage_bytes) {
    return admission("DENY", ["storage limit exceeded"]);
  }
  if (request.egress_bytes > policy.max_egress_bytes) {
    return admission("DENY", ["egress limit exceeded"]);
  }

  if (operationNeedsFilesystem(request.operation)) {
    if (hasTraversal(request.requested_path) || hasTraversal(request.resolved_path)) {
      return admission("DENY", ["path traversal denied"]);
    }
    if (
      anyDenyRootContains(policy.fs_deny_roots, request.requested_path) ||
      anyDenyRootContains(policy.fs_deny_roots, request.resolved_path)
    ) {
      return admission("DENY", ["deny root takes priority"]);
    }
    const allowedRoots = request.operation === "write" ? policy.fs_write_roots : policy.fs_read_roots;
    if (!anyRootContains(allowedRoots, request.requested_path) || !anyRootContains(allowedRoots, request.resolved_path)) {
      return admission("DENY", ["path is outside canonical sandbox roots"]);
    }
    if (request.is_symlink && request.requested_path !== request.resolved_path) {
      if (!anyRootContains(allowedRoots, request.resolved_path) || anyDenyRootContains(policy.fs_deny_roots, request.resolved_path)) {
        return admission("DENY", ["symlink escape denied"]);
      }
    }
  }

  if (request.operation === "network") {
    if (policy.network_default !== "deny") {
      return admission("DENY", ["network default must remain deny"]);
    }
    const classReason = networkClassDenyReason(request.network_class);
    if (classReason) return admission("DENY", [classReason]);
    if (!policy.internet_allowed && request.network_class === "internet") {
      return admission("DENY", ["internet egress denied"]);
    }
    if (!policy.local_network_allowed && (request.network_class === "localhost" || request.network_class === "lan")) {
      return admission("DENY", ["local network denied"]);
    }
    const hostReason = hostClassDenyReason(request.host);
    if (hostReason) return admission("DENY", [hostReason]);
    if (policy.deny_hosts.includes(request.host)) {
      return admission("DENY", ["deny host takes priority"]);
    }
    if (!policy.allow_hosts.includes(request.host)) {
      return admission("DENY", ["unknown destination denied"]);
    }
    if (!policy.ports.includes(request.port) || !policy.protocols.includes(request.protocol)) {
      return admission("DENY", ["port or protocol not allowed"]);
    }
    if (request.redirect) {
      return admission("DENY", ["redirect bypass denied"]);
    }
    if (request.dns_rebinding) {
      return admission("DENY", ["DNS rebinding denied"]);
    }
  }

  if (request.operation === "credential") {
    if (!request.credential_ref.startsWith("ref:") || !policy.credential_refs.includes(request.credential_ref)) {
      return admission("DENY", ["unapproved credential reference denied"]);
    }
    if (policy.credential_ttl_ms <= 0) {
      return admission("DENY", ["credential TTL required"]);
    }
  }

  if (request.operation === "spawn") {
    if (!policy.allow_subprocess) {
      return admission("DENY", ["subprocess not permitted"]);
    }
    if (request.inherited_env) {
      return admission("DENY", ["subprocess inheritance of process env denied"]);
    }
    if (request.subprocess_escape) {
      return admission("DENY", ["subprocess escape denied"]);
    }
    if (!policy.capability_digests.includes(request.capability_digest)) {
      return admission("DENY", ["unpinned capability digest denied"]);
    }
  }

  if (request.operation === "teardown" && !request.teardown_complete) {
    return admission("BLOCKED", ["incomplete sandbox teardown blocks admission"]);
  }

  return admission("CONTRACT_OK", [
    "R1 sandbox policy accepted; CONTRACT_OK is not execution, merge, or release permission",
  ]);
}
