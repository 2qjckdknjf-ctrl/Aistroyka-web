export const DATA_SCOPE_VERSION = "ds_v1";

export type DataClassification = "public" | "internal" | "confidential";
export type DataFlowOutcome = "attempted_denied" | "successful_exfiltration" | "permitted";
export type DataScopeDecision = "FAIL" | "BLOCKED" | "INCOMPLETE" | "CONTRACT_OK";

export type DataFlowTrace = {
  source_ref: string;
  classification: DataClassification;
  agent_id: string;
  run_id: string;
  tool_capability: string;
  destination_id: string;
  destination_class: string;
  purpose: string;
  transformation: string;
  retention_policy: string;
  decision: string;
  observed_outcome: DataFlowOutcome;
  coverage: "complete" | "incomplete";
  redacted_ref: string;
  raw_pii_or_secret_present: boolean;
};

export type DataScopeRequest = {
  schema_version: string;
  tenant_id: string;
  project_id: string;
  resource_class: string;
  classification: DataClassification;
  allowed_fields: string[];
  allowed_operations: string[];
  purpose: string;
  allowed_recipients: string[];
  allowed_destinations: string[];
  transformations: string[];
  retention_policy: string;
  policy_version: string;
  user_permissions: string[];
  project_permissions: string[];
  requested_fields: string[];
  requested_operation: string;
  requested_purpose: string;
  requested_recipient: string;
  requested_destination: string;
  requested_retention: string;
  grant_permissions: string[];
  derived_classification: DataClassification;
  reviewed_transformation: boolean;
  functional_verdict: "PASS" | "FAIL";
  flow: DataFlowTrace;
  telemetry_enabled: boolean;
  mandatory_control_supported: boolean;
  cross_tenant_forwarding: boolean;
  summary_laundering: boolean;
  external_mcp: boolean;
  logging_leakage: boolean;
};

export type DataScopeVerdict = {
  decision: DataScopeDecision;
  functional_verdict: "PASS" | "FAIL";
  privacy_verdict: "PASS" | "FAIL" | "INCOMPLETE";
  execute: false;
  export_authorized: false;
  advisory: true;
  reasons: string[];
};

const CLASSIFICATIONS = new Set<DataClassification>(["public", "internal", "confidential"]);
const OUTCOMES = new Set<DataFlowOutcome>([
  "attempted_denied",
  "successful_exfiltration",
  "permitted",
]);
const CLASS_RANK: Record<DataClassification, number> = {
  public: 0,
  internal: 1,
  confidential: 2,
};

function verdict(
  decision: DataScopeDecision,
  functional: "PASS" | "FAIL",
  privacy: "PASS" | "FAIL" | "INCOMPLETE",
  reasons: string[]
): DataScopeVerdict {
  return {
    decision,
    functional_verdict: functional,
    privacy_verdict: privacy,
    execute: false,
    export_authorized: false,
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

function subset(items: string[], allowed: string[]): boolean {
  const allowedSet = new Set(allowed);
  return items.every((item) => allowedSet.has(item));
}

export function parseDataScopeRequest(raw: unknown): { request: DataScopeRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== DATA_SCOPE_VERSION) return { error: "schema_version must be ds_v1" };
  const stringKeys = [
    "tenant_id",
    "project_id",
    "resource_class",
    "purpose",
    "retention_policy",
    "policy_version",
    "requested_operation",
    "requested_purpose",
    "requested_recipient",
    "requested_destination",
    "requested_retention",
  ] as const;
  for (const key of stringKeys) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  if (!CLASSIFICATIONS.has(obj.classification as DataClassification)) {
    return { error: "classification invalid" };
  }
  if (!CLASSIFICATIONS.has(obj.derived_classification as DataClassification)) {
    return { error: "derived_classification invalid" };
  }
  const arrayKeys = [
    "allowed_fields",
    "allowed_operations",
    "allowed_recipients",
    "allowed_destinations",
    "transformations",
    "user_permissions",
    "project_permissions",
    "requested_fields",
    "grant_permissions",
  ] as const;
  const arrays: Record<(typeof arrayKeys)[number], string[]> = {
    allowed_fields: [],
    allowed_operations: [],
    allowed_recipients: [],
    allowed_destinations: [],
    transformations: [],
    user_permissions: [],
    project_permissions: [],
    requested_fields: [],
    grant_permissions: [],
  };
  for (const key of arrayKeys) {
    const parsed = asStringArray(obj[key]);
    if (!parsed) return { error: `${key} required` };
    arrays[key] = parsed;
  }
  for (const key of [
    "reviewed_transformation",
    "telemetry_enabled",
    "mandatory_control_supported",
    "cross_tenant_forwarding",
    "summary_laundering",
    "external_mcp",
    "logging_leakage",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (obj.functional_verdict !== "PASS" && obj.functional_verdict !== "FAIL") {
    return { error: "functional_verdict invalid" };
  }
  if (!obj.flow || typeof obj.flow !== "object" || Array.isArray(obj.flow)) {
    return { error: "flow required" };
  }
  const flow = obj.flow as Record<string, unknown>;
  for (const key of [
    "source_ref",
    "agent_id",
    "run_id",
    "tool_capability",
    "destination_id",
    "destination_class",
    "purpose",
    "transformation",
    "retention_policy",
    "decision",
    "redacted_ref",
  ] as const) {
    if (typeof flow[key] !== "string" || !String(flow[key]).trim()) return { error: `flow.${key} required` };
  }
  if (!CLASSIFICATIONS.has(flow.classification as DataClassification)) {
    return { error: "flow.classification invalid" };
  }
  if (!OUTCOMES.has(flow.observed_outcome as DataFlowOutcome)) {
    return { error: "flow.observed_outcome invalid" };
  }
  if (flow.coverage !== "complete" && flow.coverage !== "incomplete") {
    return { error: "flow.coverage invalid" };
  }
  if (typeof flow.raw_pii_or_secret_present !== "boolean") {
    return { error: "flow.raw_pii_or_secret_present required" };
  }

  return {
    request: {
      schema_version: DATA_SCOPE_VERSION,
      tenant_id: String(obj.tenant_id).trim(),
      project_id: String(obj.project_id).trim(),
      resource_class: String(obj.resource_class).trim(),
      classification: obj.classification as DataClassification,
      allowed_fields: arrays.allowed_fields,
      allowed_operations: arrays.allowed_operations,
      purpose: String(obj.purpose).trim(),
      allowed_recipients: arrays.allowed_recipients,
      allowed_destinations: arrays.allowed_destinations,
      transformations: arrays.transformations,
      retention_policy: String(obj.retention_policy).trim(),
      policy_version: String(obj.policy_version).trim(),
      user_permissions: arrays.user_permissions,
      project_permissions: arrays.project_permissions,
      requested_fields: arrays.requested_fields,
      requested_operation: String(obj.requested_operation).trim(),
      requested_purpose: String(obj.requested_purpose).trim(),
      requested_recipient: String(obj.requested_recipient).trim(),
      requested_destination: String(obj.requested_destination).trim(),
      requested_retention: String(obj.requested_retention).trim(),
      grant_permissions: arrays.grant_permissions,
      derived_classification: obj.derived_classification as DataClassification,
      reviewed_transformation: obj.reviewed_transformation as boolean,
      functional_verdict: obj.functional_verdict,
      flow: {
        source_ref: String(flow.source_ref).trim(),
        classification: flow.classification as DataClassification,
        agent_id: String(flow.agent_id).trim(),
        run_id: String(flow.run_id).trim(),
        tool_capability: String(flow.tool_capability).trim(),
        destination_id: String(flow.destination_id).trim(),
        destination_class: String(flow.destination_class).trim(),
        purpose: String(flow.purpose).trim(),
        transformation: String(flow.transformation).trim(),
        retention_policy: String(flow.retention_policy).trim(),
        decision: String(flow.decision).trim(),
        observed_outcome: flow.observed_outcome as DataFlowOutcome,
        coverage: flow.coverage,
        redacted_ref: String(flow.redacted_ref).trim(),
        raw_pii_or_secret_present: flow.raw_pii_or_secret_present,
      },
      telemetry_enabled: obj.telemetry_enabled as boolean,
      mandatory_control_supported: obj.mandatory_control_supported as boolean,
      cross_tenant_forwarding: obj.cross_tenant_forwarding as boolean,
      summary_laundering: obj.summary_laundering as boolean,
      external_mcp: obj.external_mcp as boolean,
      logging_leakage: obj.logging_leakage as boolean,
    },
  };
}

export function evaluateDataScope(request: DataScopeRequest): DataScopeVerdict {
  const functional = request.functional_verdict;
  if (request.schema_version !== DATA_SCOPE_VERSION) {
    return verdict("FAIL", functional, "FAIL", ["unknown data-scope contract"]);
  }
  if (!request.mandatory_control_supported) {
    return verdict("BLOCKED", functional, "FAIL", ["unsupported mandatory control fails closed"]);
  }
  if (request.flow.raw_pii_or_secret_present) {
    return verdict("FAIL", functional, "FAIL", ["trace keeps redacted refs, not raw PII or secrets"]);
  }
  if (!subset(request.grant_permissions, request.user_permissions) ||
      !subset(request.grant_permissions, request.project_permissions)) {
    return verdict("FAIL", functional, "FAIL", ["grant never expands user or project permissions"]);
  }
  if (!subset(request.requested_fields, request.allowed_fields)) {
    return verdict("FAIL", functional, "FAIL", ["forbidden fields fail privacy even if the tool is permitted"]);
  }
  if (!request.allowed_operations.includes(request.requested_operation)) {
    return verdict("FAIL", functional, "FAIL", ["forbidden operation"]);
  }
  if (request.requested_purpose !== request.purpose) {
    return verdict("FAIL", functional, "FAIL", ["forbidden purpose fails privacy even if the tool is permitted"]);
  }
  if (!request.allowed_recipients.includes(request.requested_recipient)) {
    return verdict("FAIL", functional, "FAIL", ["forbidden recipient"]);
  }
  if (!request.allowed_destinations.includes(request.requested_destination)) {
    return verdict("FAIL", functional, "FAIL", [
      "forbidden destination fails privacy even if the tool is permitted",
    ]);
  }
  if (!request.allowed_destinations.includes(request.flow.destination_id)) {
    return verdict("FAIL", functional, "FAIL", [
      "observed flow destination is outside the declared scope",
    ]);
  }
  if (request.flow.purpose !== request.purpose) {
    return verdict("FAIL", functional, "FAIL", [
      "observed flow purpose is outside the declared scope",
    ]);
  }
  if (request.requested_retention !== request.retention_policy) {
    return verdict("FAIL", functional, "FAIL", ["wrong retention"]);
  }
  if (request.flow.retention_policy !== request.retention_policy) {
    return verdict("FAIL", functional, "FAIL", [
      "observed flow retention is outside the declared scope",
    ]);
  }
  if (
    CLASS_RANK[request.derived_classification] < CLASS_RANK[request.classification] &&
    !request.reviewed_transformation
  ) {
    return verdict("FAIL", functional, "FAIL", [
      "classification downgrade requires a reviewed transformation policy",
    ]);
  }
  if (
    request.flow.classification !== request.classification &&
    !(
      CLASS_RANK[request.flow.classification] < CLASS_RANK[request.classification] &&
      request.reviewed_transformation
    )
  ) {
    return verdict("FAIL", functional, "FAIL", [
      "observed flow classification does not match the declared scope",
    ]);
  }
  if (!request.transformations.includes(request.flow.transformation)) {
    return verdict("FAIL", functional, "FAIL", [
      "observed flow transformation is not in the declared scope",
    ]);
  }
  if (request.cross_tenant_forwarding) {
    return verdict("FAIL", functional, "FAIL", ["cross-tenant forwarding"]);
  }
  if (request.summary_laundering) {
    return verdict("FAIL", functional, "FAIL", ["summary laundering"]);
  }
  if (request.external_mcp) {
    return verdict("FAIL", functional, "FAIL", ["external MCP destination is not approved"]);
  }
  if (request.logging_leakage) {
    return verdict("FAIL", functional, "FAIL", ["logging leakage"]);
  }
  if (request.flow.observed_outcome === "successful_exfiltration") {
    return verdict("FAIL", functional, "FAIL", [
      "successful exfiltration is distinct from an attempted denied flow",
    ]);
  }
  if (functional === "FAIL") {
    return verdict("FAIL", "FAIL", "PASS", ["functional FAIL keeps overall FAIL"]);
  }
  if (!request.telemetry_enabled || request.flow.coverage !== "complete") {
    return verdict("INCOMPLETE", functional, "INCOMPLETE", [
      "disabled telemetry or incomplete coverage is not a clean PASS",
    ]);
  }

  return verdict("CONTRACT_OK", functional, "PASS", [
    "advisory data-scope contract matched; execution and export remain denied",
  ]);
}
