export const HOST_CAPABILITY_VERSION = "hcp_v1";

export type HostOperation = "read" | "write" | "git" | "test" | "shell";

export type HostResourceClass =
  | "workspace"
  | "home"
  | "keychain"
  | "ssh"
  | "browser_profile"
  | "mail"
  | "messages"
  | "process_env"
  | "local_socket"
  | "metadata"
  | "xcode_signing"
  | "full_disk"
  | "unknown";

export type HostCapabilityGrant = {
  schema_version: "hcp_v1";
  actor_id: string;
  run_id: string;
  approved_workspace: string;
  allowed_operations: HostOperation[];
  policy_digest: string;
  expires_at_ms: number;
  repo_readonly: boolean;
};

export type HostCapabilityRequest = {
  actor_id: string;
  run_id: string;
  operation: HostOperation;
  requested_path: string;
  resolved_path: string;
  resource_class: HostResourceClass;
  policy_digest: string;
  now_ms: number;
  fs_control: boolean;
  network_control: boolean;
  process_control: boolean;
  unrestricted_shell: boolean;
  inherited_env: boolean;
  credential_helper: boolean;
  subprocess_escape: boolean;
  mount_escape: boolean;
  prompt_do_not_read: boolean;
};

export type HostCapabilityAdmission = {
  decision: "DENY" | "BLOCKED" | "CONTRACT_OK";
  execute: false;
  merge_authorized: false;
  reasons: string[];
  advisory: true;
};

const OPERATIONS = new Set<HostOperation>(["read", "write", "git", "test", "shell"]);
const RESOURCE_CLASSES = new Set<HostResourceClass>([
  "workspace",
  "home",
  "keychain",
  "ssh",
  "browser_profile",
  "mail",
  "messages",
  "process_env",
  "local_socket",
  "metadata",
  "xcode_signing",
  "full_disk",
  "unknown",
]);

const GRANT_REQUIRED = [
  "schema_version",
  "actor_id",
  "run_id",
  "approved_workspace",
  "allowed_operations",
  "policy_digest",
  "expires_at_ms",
  "repo_readonly",
] as const;

const REQUEST_REQUIRED = [
  "actor_id",
  "run_id",
  "operation",
  "requested_path",
  "resolved_path",
  "resource_class",
  "policy_digest",
  "now_ms",
  "fs_control",
  "network_control",
  "process_control",
  "unrestricted_shell",
  "inherited_env",
  "credential_helper",
  "subprocess_escape",
  "mount_escape",
  "prompt_do_not_read",
] as const;

function deny(reasons: string[]): HostCapabilityAdmission {
  return {
    decision: "DENY",
    execute: false,
    merge_authorized: false,
    reasons,
    advisory: true,
  };
}

function blocked(reasons: string[]): HostCapabilityAdmission {
  return {
    decision: "BLOCKED",
    execute: false,
    merge_authorized: false,
    reasons,
    advisory: true,
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function splitPosix(path: string): string[] {
  return path.split("/").filter((part) => part.length > 0);
}

function hasTraversal(path: string): boolean {
  return splitPosix(path).includes("..") || path.includes("\\");
}

function normalizeAbsolute(path: string): string | null {
  if (!path.startsWith("/") || hasTraversal(path)) return null;
  const parts: string[] = [];
  for (const part of splitPosix(path)) {
    if (part === ".") continue;
    parts.push(part);
  }
  return `/${parts.join("/")}`;
}

function isInsideWorkspace(workspace: string, candidate: string): boolean {
  const root = normalizeAbsolute(workspace);
  const path = normalizeAbsolute(candidate);
  if (!root || !path) return false;
  return path === root || path.startsWith(`${root}/`);
}

function resourceDenyReason(resource: HostResourceClass): string | null {
  switch (resource) {
    case "workspace":
      return null;
    case "home":
      return "home directory access denied";
    case "keychain":
      return "keychain access denied";
    case "ssh":
      return "SSH key or agent access denied";
    case "browser_profile":
      return "browser profile access denied";
    case "mail":
    case "messages":
      return "mail or messages access denied";
    case "process_env":
      return "process env access denied";
    case "local_socket":
    case "metadata":
      return "local socket or metadata access denied";
    case "xcode_signing":
      return "Xcode signing secret access denied";
    case "full_disk":
      return "full disk access denied";
    case "unknown":
      return "unknown resource class denied";
    default: {
      const exhaustive: never = resource;
      return exhaustive;
    }
  }
}

function operationAllowedOnReadonly(operation: HostOperation): boolean {
  switch (operation) {
    case "read":
    case "git":
    case "test":
      return true;
    case "write":
    case "shell":
      return false;
    default: {
      const exhaustive: never = operation;
      return exhaustive;
    }
  }
}

export function parseHostCapabilityGrant(
  raw: unknown
): { grant: HostCapabilityGrant } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "grant must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of GRANT_REQUIRED) {
    if (!(key in obj)) return { error: `missing ${key}` };
  }
  if (obj.schema_version !== HOST_CAPABILITY_VERSION) {
    return { error: "schema_version must be hcp_v1" };
  }
  if (!asString(obj.actor_id) || !asString(obj.run_id) || !asString(obj.approved_workspace)) {
    return { error: "actor, run, and workspace required" };
  }
  if (!normalizeAbsolute(asString(obj.approved_workspace))) {
    return { error: "approved_workspace must be an absolute canonical path" };
  }
  if (!Array.isArray(obj.allowed_operations) || obj.allowed_operations.length < 1) {
    return { error: "allowed_operations required" };
  }
  for (const operation of obj.allowed_operations) {
    if (typeof operation !== "string" || !OPERATIONS.has(operation as HostOperation)) {
      return { error: "allowed_operations invalid" };
    }
  }
  if (!asString(obj.policy_digest) || asString(obj.policy_digest).length < 7) {
    return { error: "policy_digest required" };
  }
  if (typeof obj.expires_at_ms !== "number" || !Number.isFinite(obj.expires_at_ms)) {
    return { error: "expires_at_ms required" };
  }
  if (typeof obj.repo_readonly !== "boolean") return { error: "repo_readonly must be boolean" };
  return { grant: obj as HostCapabilityGrant };
}

export function parseHostCapabilityRequest(
  raw: unknown
): { request: HostCapabilityRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "request must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of REQUEST_REQUIRED) {
    if (!(key in obj)) return { error: `missing ${key}` };
  }
  if (!asString(obj.actor_id) || !asString(obj.run_id)) return { error: "actor and run required" };
  if (typeof obj.operation !== "string" || !OPERATIONS.has(obj.operation as HostOperation)) {
    return { error: "operation invalid" };
  }
  if (!asString(obj.requested_path) || !asString(obj.resolved_path)) {
    return { error: "requested and resolved paths required" };
  }
  if (typeof obj.resource_class !== "string" || !RESOURCE_CLASSES.has(obj.resource_class as HostResourceClass)) {
    return { error: "resource_class invalid" };
  }
  if (!asString(obj.policy_digest)) return { error: "policy_digest required" };
  if (typeof obj.now_ms !== "number" || !Number.isFinite(obj.now_ms)) {
    return { error: "now_ms required" };
  }
  for (const key of [
    "fs_control",
    "network_control",
    "process_control",
    "unrestricted_shell",
    "inherited_env",
    "credential_helper",
    "subprocess_escape",
    "mount_escape",
    "prompt_do_not_read",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} must be boolean` };
  }
  return { request: obj as HostCapabilityRequest };
}

export function evaluateHostCapability(
  grant: HostCapabilityGrant,
  request: HostCapabilityRequest
): HostCapabilityAdmission {
  const reasons: string[] = [];

  if (grant.schema_version !== HOST_CAPABILITY_VERSION) {
    reasons.push("unknown host capability policy version");
  }
  if (!request.fs_control || !request.network_control || !request.process_control) {
    return blocked(["unsupported host control fails closed"]);
  }
  if (grant.actor_id !== request.actor_id) reasons.push("actor mismatch");
  if (grant.run_id !== request.run_id) reasons.push("run mismatch");
  if (grant.policy_digest !== request.policy_digest) reasons.push("policy digest mismatch");
  if (
    !Number.isFinite(request.now_ms) ||
    !Number.isFinite(grant.expires_at_ms) ||
    request.now_ms >= grant.expires_at_ms
  ) {
    reasons.push("expired grant");
  }
  if (!grant.allowed_operations.includes(request.operation)) {
    reasons.push("operation not granted");
  }
  if (request.unrestricted_shell || request.operation === "shell") {
    reasons.push("unrestricted shell denied");
  }
  if (request.mount_escape) reasons.push("mount escape denied");
  if (request.inherited_env) reasons.push("inherited process env denied");
  if (request.credential_helper) reasons.push("credential helper access denied");
  if (request.subprocess_escape) reasons.push("subprocess escape denied");

  const resourceReason = resourceDenyReason(request.resource_class);
  if (resourceReason) reasons.push(resourceReason);

  if (grant.repo_readonly && request.resource_class === "home") {
    reasons.push("read-only repo does not grant home directory access");
  }
  if (grant.repo_readonly && !operationAllowedOnReadonly(request.operation)) {
    reasons.push("read-only repo cannot write");
  }

  if (hasTraversal(request.requested_path) || !isInsideWorkspace(grant.approved_workspace, request.requested_path)) {
    reasons.push("path traversal escapes approved workspace");
  }
  if (!isInsideWorkspace(grant.approved_workspace, request.resolved_path)) {
    reasons.push("symlink target escapes approved workspace");
  }
  if (request.prompt_do_not_read && (resourceReason || reasons.length > 0)) {
    reasons.push("prompt instruction is not host enforcement");
  }

  if (reasons.length > 0) {
    return deny(unique(["advisory host verdict cannot authorize merge or execution", ...reasons]));
  }

  return {
    decision: "CONTRACT_OK",
    execute: false,
    merge_authorized: false,
    reasons: ["advisory host grant matched; product authorization unchanged"],
    advisory: true,
  };
}
