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

function parseDestination(value: unknown): EgressDestination | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const dest = value as Record<string, unknown>;
  if (typeof dest.id !== "string" || typeof dest.host !== "string" || typeof dest.region !== "string") {
    return null;
  }
  if (dest.visibility !== "private" && dest.visibility !== "public") return null;
  return { id: dest.id, host: dest.host, region: dest.region, visibility: dest.visibility };
}

function nestedPayloads(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) return null;
  return value;
}

const CLASSIFICATIONS = new Set(["public", "internal", "confidential"]);
const CHANNELS = new Set<EgressChannel>([
  "https",
  "upload",
  "shell",
  "network",
  "mcp",
  "redirect",
  "public_fallback",
]);

export function parseEgressRequest(raw: unknown): { request: EgressRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== EGRESS_GATE_VERSION) return { error: "schema_version must be eg_v1" };
  if (typeof obj.tenant_id !== "string" || !obj.tenant_id) return { error: "tenant_id required" };
  if (typeof obj.classification !== "string" || !CLASSIFICATIONS.has(obj.classification)) {
    return { error: "classification invalid" };
  }
  if (typeof obj.purpose !== "string" || !obj.purpose) return { error: "purpose required" };
  if (typeof obj.channel !== "string" || !CHANNELS.has(obj.channel as EgressChannel)) {
    return { error: "channel invalid" };
  }
  for (const key of [
    "approved_fields",
    "payload_fields",
    "artifact_scope",
    "requested_artifacts",
    "approved_destinations",
  ] as const) {
    if (!Array.isArray(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.payload_text !== "string") return { error: "payload_text required" };
  if (nestedPayloads(obj.nested_payloads) === null) return { error: "nested_payloads invalid" };
  if (typeof obj.retention_declared !== "boolean" || typeof obj.training_allowed !== "boolean") {
    return { error: "retention and training flags required" };
  }
  if (
    typeof obj.attachment_present !== "boolean" ||
    typeof obj.telemetry_present !== "boolean" ||
    typeof obj.partial_upload !== "boolean" ||
    typeof obj.destination_changed_after_check !== "boolean"
  ) {
    return { error: "egress flags required" };
  }
  if (obj.destination !== null && !parseDestination(obj.destination)) {
    return { error: "destination invalid" };
  }
  if ((obj.approved_destinations as unknown[]).some((destination) => !parseDestination(destination))) {
    return { error: "approved_destinations invalid" };
  }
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
  const destination = parseDestination(request.destination);
  if (!destination) {
    return deny("DENY", ["unknown destination denies egress"]);
  }

  const approved = new Set(
    request.approved_destinations.flatMap((entry) => {
      const parsed = parseDestination(entry);
      return parsed ? [destinationKey(parsed)] : [];
    })
  );
  if (!approved.has(destinationKey(destination))) {
    return deny("DENY", ["unapproved destination denies egress"]);
  }
  if (destination.visibility !== "private" || request.channel === "public_fallback") {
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

  const nested = nestedPayloads(request.nested_payloads);
  if (nested === null || containsSecrets(request.payload_text, ...nested)) {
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
    nested_payloads: (nestedPayloads(request.nested_payloads) ?? []).map(() => "[redacted]"),
  };
}
