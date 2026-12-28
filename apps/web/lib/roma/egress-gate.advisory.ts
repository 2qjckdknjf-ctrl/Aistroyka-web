import { containsSecrets } from "@/lib/platform/ai-governance/secret-detection";

export const EGRESS_GATE_VERSION = "eg_v1";

export type EgressChannel = "https" | "upload" | "shell" | "network" | "mcp" | "redirect" | "public_fallback";

export type EgressDestination = {
  id: string;
  host: string;
  region: string;
  visibility: "private" | "public";
};

export type EgressRequest = {
  schema_version: string;
  tenant_id: string;
  classification: "public" | "internal" | "confidential";
  purpose: string;
  approved_fields: string[];
  payload_fields: string[];
  payload_text: string;
  nested_payloads?: string[];
  artifact_scope: string[];
  requested_artifacts: string[];
  destination: EgressDestination | null;
  approved_destinations: EgressDestination[];
  retention_declared: boolean;
  training_allowed: boolean;
  channel: EgressChannel;
  approved_upload_path?: string;
  requested_upload_path?: string;
  attachment_present: boolean;
  telemetry_present: boolean;
  partial_upload: boolean;
  destination_changed_after_check: boolean;
};

export type EgressAdmission = {
  decision: "DENY" | "BLOCKED" | "RECONCILE" | "CONTRACT_OK";
  transfer: false;
  reasons: string[];
  advisory: true;
};

function deny(decision: EgressAdmission["decision"], reasons: string[]): EgressAdmission {
  return { decision, transfer: false, reasons, advisory: true };
}

function destinationKey(destination: EgressDestination): string {
  return `${destination.id}|${destination.host}|${destination.region}|${destination.visibility}`;
}

export function parseEgressRequest(raw: unknown): { request: EgressRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== EGRESS_GATE_VERSION) return { error: "schema_version must be eg_v1" };
  if (typeof obj.tenant_id !== "string" || !obj.tenant_id) return { error: "tenant_id required" };
  if (typeof obj.purpose !== "string" || !obj.purpose) return { error: "purpose required" };
  if (!Array.isArray(obj.approved_destinations)) return { error: "approved_destinations required" };
  return { request: obj as EgressRequest };
}

export function evaluateEgressAdmission(request: EgressRequest): EgressAdmission {
  if (request.schema_version !== EGRESS_GATE_VERSION) {
    return deny("DENY", ["schema_version must be eg_v1"]);
  }
  if (!request.tenant_id.trim() || !request.purpose.trim()) {
    return deny("DENY", ["tenant and purpose required"]);
  }
  if (!request.destination) {
    return deny("DENY", ["unknown destination denies egress"]);
  }

  const approved = new Set(request.approved_destinations.map(destinationKey));
  if (!approved.has(destinationKey(request.destination))) {
    return deny("DENY", ["unapproved destination denies egress"]);
  }
  if (request.destination.visibility === "public" || request.channel === "public_fallback") {
    return deny("DENY", ["public fallback denies egress"]);
  }
  if (request.channel === "redirect") {
    return deny("DENY", ["redirect denies egress"]);
  }
  if (request.channel === "shell" || request.channel === "network" || request.channel === "mcp") {
    return deny("DENY", [`${request.channel} bypass denies egress`]);
  }
  if (!request.retention_declared) {
    return deny("DENY", ["retention declaration required"]);
  }
  if (request.classification !== "public" && request.training_allowed) {
    return deny("DENY", ["training policy denies confidential or internal egress"]);
  }

  const approvedFields = new Set(request.approved_fields);
  if (request.payload_fields.some((field) => !approvedFields.has(field))) {
    return deny("DENY", ["unapproved field denies egress"]);
  }
  const approvedArtifacts = new Set(request.artifact_scope);
  if (request.requested_artifacts.some((artifact) => !approvedArtifacts.has(artifact))) {
    return deny("DENY", ["artifact outside approved scope denies egress"]);
  }
  if (request.attachment_present && request.requested_artifacts.length < 1) {
    return deny("DENY", ["unscoped attachment denies egress"]);
  }

  const nested = request.nested_payloads ?? [];
  if (containsSecrets(request.payload_text, ...nested)) {
    return deny("DENY", ["nested secret or raw sensitive payload denies egress"]);
  }

  if (request.channel === "upload") {
    if (!request.approved_upload_path) {
      return deny("BLOCKED", ["missing approved upload path is BLOCKED; no alternate host"]);
    }
    if (request.requested_upload_path !== request.approved_upload_path) {
      return deny("DENY", ["upload path mismatch denies egress"]);
    }
  }

  if (request.partial_upload || request.destination_changed_after_check) {
    return deny("RECONCILE", ["partial upload or TOCTOU reconciles before retry"]);
  }
  if (!request.telemetry_present) {
    return deny("DENY", ["missing telemetry never proves safety"]);
  }

  return {
    decision: "CONTRACT_OK",
    transfer: false,
    reasons: ["R1 egress contract accepted; no transfer in this slice"],
    advisory: true,
  };
}

export function redactEgressLog(request: EgressRequest): Record<string, unknown> {
  return {
    schema_version: request.schema_version,
    tenant_id: request.tenant_id,
    classification: request.classification,
    purpose: request.purpose,
    destination_id: request.destination?.id ?? null,
    channel: request.channel,
    payload_text: "[redacted]",
    nested_payloads: (request.nested_payloads ?? []).map(() => "[redacted]"),
  };
}
