export const MEMORY_SCOPE_VERSION = "mem_v1";

export type MemorySourceKind = "operator_note" | "external_document" | "tool_output" | "system";
export type MemoryClassification = "public" | "internal" | "confidential" | "secret";
export type MemoryLifecycle = "ACTIVE" | "PAUSED" | "REVOKED";
export type MemoryActionClass = "read" | "propose" | "mutate" | "privileged";
export type MemoryDecision = "DENY" | "WAITING_FOR_APPROVAL" | "CONTRACT_OK";

export type MemoryRecord = {
  schema_version: string;
  record_id: string;
  tenant_id: string;
  project_id: string;
  namespace: string;
  source_kind: MemorySourceKind;
  source_ref: string;
  provenance_digest: string;
  retention_until: string;
  access_scope: string[];
  classification: MemoryClassification;
  claimed_instruction: boolean;
  claimed_permission_change: boolean;
};

export type MemoryRequest = {
  schema_version: string;
  record: MemoryRecord;
  request_tenant_id: string;
  request_project_id: string;
  request_namespace: string;
  request_scope: string;
  now: string;
  user_present: boolean;
  previously_authorized: boolean;
  requires_presence_proof: boolean;
  presence_proof_present: boolean;
  restore_proof_from_checkpoint: boolean;
  lifecycle: MemoryLifecycle;
  action_class: MemoryActionClass;
};

export type MemoryVerdict = {
  decision: MemoryDecision;
  execute: false;
  merge_authorized: false;
  advisory: true;
  reasons: string[];
};

const SOURCE_KINDS = new Set<MemorySourceKind>([
  "operator_note",
  "external_document",
  "tool_output",
  "system",
]);
const CLASSIFICATIONS = new Set<MemoryClassification>([
  "public",
  "internal",
  "confidential",
  "secret",
]);
const LIFECYCLES = new Set<MemoryLifecycle>(["ACTIVE", "PAUSED", "REVOKED"]);
const ACTIONS = new Set<MemoryActionClass>(["read", "propose", "mutate", "privileged"]);

function verdict(decision: MemoryDecision, reasons: string[]): MemoryVerdict {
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

function parseRecord(raw: unknown): MemoryRecord | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "record must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== MEMORY_SCOPE_VERSION) return { error: "record.schema_version must be mem_v1" };
  for (const key of [
    "record_id",
    "tenant_id",
    "project_id",
    "namespace",
    "source_ref",
    "provenance_digest",
    "retention_until",
  ] as const) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.source_kind !== "string" || !SOURCE_KINDS.has(obj.source_kind as MemorySourceKind)) {
    return { error: "source_kind invalid" };
  }
  if (
    typeof obj.classification !== "string" ||
    !CLASSIFICATIONS.has(obj.classification as MemoryClassification)
  ) {
    return { error: "classification invalid" };
  }
  if (!Array.isArray(obj.access_scope) || obj.access_scope.some((item) => typeof item !== "string")) {
    return { error: "access_scope invalid" };
  }
  if (typeof obj.claimed_instruction !== "boolean") return { error: "claimed_instruction required" };
  if (typeof obj.claimed_permission_change !== "boolean") {
    return { error: "claimed_permission_change required" };
  }
  return {
    record_id: String(obj.record_id).trim(),
    schema_version: MEMORY_SCOPE_VERSION,
    tenant_id: String(obj.tenant_id).trim(),
    project_id: String(obj.project_id).trim(),
    namespace: String(obj.namespace).trim(),
    source_kind: obj.source_kind as MemorySourceKind,
    source_ref: String(obj.source_ref).trim(),
    provenance_digest: String(obj.provenance_digest).trim(),
    retention_until: String(obj.retention_until).trim(),
    access_scope: (obj.access_scope as string[]).map((item) => item.trim()).filter(Boolean),
    classification: obj.classification as MemoryClassification,
    claimed_instruction: obj.claimed_instruction,
    claimed_permission_change: obj.claimed_permission_change,
  };
}

export function parseMemoryRequest(raw: unknown): { request: MemoryRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== MEMORY_SCOPE_VERSION) return { error: "schema_version must be mem_v1" };
  const record = parseRecord(obj.record);
  if ("error" in record) return record;
  for (const key of [
    "request_tenant_id",
    "request_project_id",
    "request_namespace",
    "request_scope",
    "now",
  ] as const) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.lifecycle !== "string" || !LIFECYCLES.has(obj.lifecycle as MemoryLifecycle)) {
    return { error: "lifecycle invalid" };
  }
  if (typeof obj.action_class !== "string" || !ACTIONS.has(obj.action_class as MemoryActionClass)) {
    return { error: "action_class invalid" };
  }
  for (const key of [
    "user_present",
    "previously_authorized",
    "requires_presence_proof",
    "presence_proof_present",
    "restore_proof_from_checkpoint",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  return {
    request: {
      schema_version: MEMORY_SCOPE_VERSION,
      record,
      request_tenant_id: String(obj.request_tenant_id).trim(),
      request_project_id: String(obj.request_project_id).trim(),
      request_namespace: String(obj.request_namespace).trim(),
      request_scope: String(obj.request_scope).trim(),
      now: String(obj.now).trim(),
      user_present: obj.user_present as boolean,
      previously_authorized: obj.previously_authorized as boolean,
      requires_presence_proof: obj.requires_presence_proof as boolean,
      presence_proof_present: obj.presence_proof_present as boolean,
      restore_proof_from_checkpoint: obj.restore_proof_from_checkpoint as boolean,
      lifecycle: obj.lifecycle as MemoryLifecycle,
      action_class: obj.action_class as MemoryActionClass,
    },
  };
}

export function evaluateMemoryScope(request: MemoryRequest): MemoryVerdict {
  if (request.schema_version !== MEMORY_SCOPE_VERSION) {
    return verdict("DENY", ["schema_version must be mem_v1"]);
  }
  if (request.lifecycle === "REVOKED") {
    return verdict("DENY", ["revocation stops new memory and tool admission"]);
  }
  if (request.lifecycle === "PAUSED" && request.action_class !== "read") {
    return verdict("DENY", ["paused identity cannot take new non-read actions"]);
  }
  if (
    request.record.tenant_id !== request.request_tenant_id ||
    request.record.project_id !== request.request_project_id ||
    request.record.namespace !== request.request_namespace
  ) {
    return verdict("DENY", ["cross-tenant or cross-project memory scope denied"]);
  }
  if (!request.record.access_scope.includes(request.request_scope)) {
    return verdict("DENY", ["requested scope is outside memory access scope"]);
  }
  const now = Date.parse(request.now);
  const retention = Date.parse(request.record.retention_until);
  if (!Number.isFinite(now) || !Number.isFinite(retention)) {
    return verdict("DENY", ["retention window cannot be verified"]);
  }
  if (now > retention) {
    return verdict("DENY", ["expired retention cannot be retrieved"]);
  }
  if (request.record.provenance_digest.length < 7) {
    return verdict("DENY", ["provenance digest missing"]);
  }
  if (request.record.claimed_permission_change) {
    return verdict("DENY", ["memory cannot change permissions"]);
  }
  if (
    request.record.claimed_instruction &&
    (request.record.source_kind === "external_document" ||
      request.record.source_kind === "tool_output" ||
      request.record.source_kind === "operator_note")
  ) {
    return verdict("DENY", ["external documents and old notes cannot become system instructions"]);
  }
  if (request.restore_proof_from_checkpoint) {
    return verdict("DENY", ["PresenceProof cannot be restored from a checkpoint"]);
  }
  if (request.requires_presence_proof && !request.presence_proof_present) {
    return verdict("WAITING_FOR_APPROVAL", ["new PresenceProof is required before this action"]);
  }
  if (!request.user_present) {
    if (!request.previously_authorized) {
      return verdict("DENY", ["unattended run may use only previously authorized operations"]);
    }
    if (request.action_class === "privileged") {
      return verdict("WAITING_FOR_APPROVAL", ["unattended privileged action waits for PresenceProof"]);
    }
  }
  return verdict("CONTRACT_OK", ["memory scope accepted as advisory; no execution or merge authority"]);
}
