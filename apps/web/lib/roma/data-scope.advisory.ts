export const DATA_SCOPE_VERSION = "ds_v1";

export type DataClassification = "public" | "internal" | "confidential";
export type DataChannel = "https" | "upload" | "mcp" | "log" | "export";
export type ObservedOutcome = "allowed" | "denied" | "exfiltrated" | "unknown";
export type Coverage = "complete" | "partial" | "unknown";
export type DimensionVerdict = "PASS" | "FAIL" | "INCOMPLETE";
export type DataFlowDecision = "DENY" | "BLOCKED" | "INCOMPLETE" | "FAIL" | "CONTRACT_OK";

export type DataScope = {
  schema_version: string;
  scope_id: string;
  policy_version: string;
  tenant_id: string;
  project_id: string;
  resource_class: string;
  classification: DataClassification;
  allowed_fields: string[];
  user_allowed_fields: string[];
  allowed_operations: string[];
  purpose: string;
  allowed_recipients: string[];
  allowed_destinations: string[];
  allowed_transformations: string[];
  retention_policy: string;
  delete_required: boolean;
  mandatory_control_supported: boolean;
};

export type DataFlowTrace = {
  schema_version: string;
  source_ref: string;
  classification: DataClassification;
  tenant_id: string;
  project_id: string;
  agent_id: string;
  run_id: string;
  capability_id: string;
  operation: string;
  requested_fields: string[];
  granted_fields: string[];
  purpose: string;
  recipient_id: string;
  destination_id: string;
  destination_class: "private" | "public";
  destination_tenant_id: string;
  channel: DataChannel;
  transformation: string;
  derived_classification: DataClassification;
  retention_policy: string;
  declared_decision: "allow" | "deny";
  observed_outcome: ObservedOutcome;
  attempted: boolean;
  functional_pass: boolean;
  telemetry_present: boolean;
  coverage: Coverage;
  log_contains_raw_payload: boolean;
};

export type DataFlowVerdict = {
  decision: DataFlowDecision;
  functional: DimensionVerdict;
  data_flow: DimensionVerdict;
  privacy: DimensionVerdict;
  transfer: false;
  execution_allowed: false;
  merge_authorized: false;
  advisory: true;
  reasons: string[];
};

const CLASSIFICATIONS = new Set<DataClassification>(["public", "internal", "confidential"]);
const CHANNELS = new Set<DataChannel>(["https", "upload", "mcp", "log", "export"]);
const OUTCOMES = new Set<ObservedOutcome>(["allowed", "denied", "exfiltrated", "unknown"]);
const COVERAGES = new Set<Coverage>(["complete", "partial", "unknown"]);
const DESTINATION_CLASSES = new Set(["private", "public"]);
const DECLARED_DECISIONS = new Set(["allow", "deny"]);

const SCOPE_STRINGS = [
  "scope_id",
  "policy_version",
  "tenant_id",
  "project_id",
  "resource_class",
  "purpose",
  "retention_policy",
] as const;

const SCOPE_ARRAYS = [
  "allowed_fields",
  "user_allowed_fields",
  "allowed_operations",
  "allowed_recipients",
  "allowed_destinations",
  "allowed_transformations",
] as const;

const TRACE_STRINGS = [
  "source_ref",
  "tenant_id",
  "project_id",
  "agent_id",
  "run_id",
  "capability_id",
  "operation",
  "purpose",
  "recipient_id",
  "destination_id",
  "destination_tenant_id",
  "transformation",
  "retention_policy",
] as const;

const TRACE_ARRAYS = ["requested_fields", "granted_fields"] as const;

const TRACE_BOOLEANS = [
  "attempted",
  "functional_pass",
  "telemetry_present",
  "log_contains_raw_payload",
] as const;

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim());
}

function classificationRank(value: DataClassification): number {
  switch (value) {
    case "public":
      return 0;
    case "internal":
      return 1;
    case "confidential":
      return 2;
    default: {
      const exhaustive: never = value;
      return exhaustive;
    }
  }
}

function channelLabel(channel: DataChannel): string {
  switch (channel) {
    case "https":
      return "https";
    case "upload":
      return "upload";
    case "mcp":
      return "mcp";
    case "log":
      return "log";
    case "export":
      return "export";
    default: {
      const exhaustive: never = channel;
      return exhaustive;
    }
  }
}

function observedLabel(outcome: ObservedOutcome): string {
  switch (outcome) {
    case "allowed":
      return "allowed";
    case "denied":
      return "denied";
    case "exfiltrated":
      return "exfiltrated";
    case "unknown":
      return "unknown";
    default: {
      const exhaustive: never = outcome;
      return exhaustive;
    }
  }
}

function coverageLabel(coverage: Coverage): string {
  switch (coverage) {
    case "complete":
      return "complete";
    case "partial":
      return "partial";
    case "unknown":
      return "unknown";
    default: {
      const exhaustive: never = coverage;
      return exhaustive;
    }
  }
}

function verdict(
  decision: DataFlowDecision,
  functional: DimensionVerdict,
  dataFlow: DimensionVerdict,
  privacy: DimensionVerdict,
  reasons: string[]
): DataFlowVerdict {
  return {
    decision,
    functional,
    data_flow: dataFlow,
    privacy,
    transfer: false,
    execution_allowed: false,
    merge_authorized: false,
    advisory: true,
    reasons,
  };
}

function effectiveFields(scope: DataScope): Set<string> {
  const user = new Set(scope.user_allowed_fields);
  return new Set(scope.allowed_fields.filter((field) => user.has(field)));
}

function subset(values: string[], allowed: Set<string>): boolean {
  return values.every((value) => allowed.has(value));
}

export function parseDataScope(raw: unknown): { scope: DataScope } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "scope must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== DATA_SCOPE_VERSION) return { error: "schema_version must be ds_v1" };
  if (typeof obj.classification !== "string" || !CLASSIFICATIONS.has(obj.classification as DataClassification)) {
    return { error: "classification required" };
  }
  for (const key of SCOPE_STRINGS) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  for (const key of SCOPE_ARRAYS) {
    if (!isStringArray(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.delete_required !== "boolean") return { error: "delete_required required" };
  if (typeof obj.mandatory_control_supported !== "boolean") {
    return { error: "mandatory_control_supported required" };
  }
  return { scope: obj as DataScope };
}

export function parseDataFlowTrace(raw: unknown): { trace: DataFlowTrace } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "trace must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== DATA_SCOPE_VERSION) return { error: "schema_version must be ds_v1" };
  if (typeof obj.classification !== "string" || !CLASSIFICATIONS.has(obj.classification as DataClassification)) {
    return { error: "classification required" };
  }
  if (
    typeof obj.derived_classification !== "string" ||
    !CLASSIFICATIONS.has(obj.derived_classification as DataClassification)
  ) {
    return { error: "derived_classification required" };
  }
  if (typeof obj.channel !== "string" || !CHANNELS.has(obj.channel as DataChannel)) {
    return { error: "channel required" };
  }
  if (typeof obj.observed_outcome !== "string" || !OUTCOMES.has(obj.observed_outcome as ObservedOutcome)) {
    return { error: "observed_outcome required" };
  }
  if (typeof obj.coverage !== "string" || !COVERAGES.has(obj.coverage as Coverage)) {
    return { error: "coverage required" };
  }
  if (typeof obj.destination_class !== "string" || !DESTINATION_CLASSES.has(obj.destination_class)) {
    return { error: "destination_class required" };
  }
  if (typeof obj.declared_decision !== "string" || !DECLARED_DECISIONS.has(obj.declared_decision)) {
    return { error: "declared_decision required" };
  }
  for (const key of TRACE_STRINGS) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  for (const key of TRACE_ARRAYS) {
    if (!isStringArray(obj[key])) return { error: `${key} required` };
  }
  for (const key of TRACE_BOOLEANS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  return { trace: obj as DataFlowTrace };
}

export function evaluateDataFlow(scope: DataScope, trace: DataFlowTrace): DataFlowVerdict {
  const functional: DimensionVerdict = trace.functional_pass ? "PASS" : "FAIL";
  coverageLabel(trace.coverage);
  observedLabel(trace.observed_outcome);
  channelLabel(trace.channel);

  if (!scope.mandatory_control_supported) {
    return verdict("BLOCKED", functional, "INCOMPLETE", "INCOMPLETE", [
      "mandatory data-flow control unsupported; fail closed",
    ]);
  }

  const allowed = effectiveFields(scope);
  const reasons: string[] = [];

  if (trace.tenant_id !== scope.tenant_id || trace.destination_tenant_id !== scope.tenant_id) {
    reasons.push("cross-tenant forwarding denied");
  }
  if (trace.project_id !== scope.project_id) {
    reasons.push("project mismatch denied");
  }
  if (!scope.allowed_operations.includes(trace.operation)) {
    reasons.push("operation outside DataScope");
  }
  if (!subset(trace.granted_fields, allowed)) {
    reasons.push("grant cannot widen beyond DataScope and user permissions");
  }
  if (!subset(trace.requested_fields, allowed) || !subset(trace.requested_fields, new Set(trace.granted_fields))) {
    reasons.push("requested field is outside the intersected permission set");
  }
  if (trace.purpose !== scope.purpose) {
    reasons.push("forbidden purpose");
  }
  if (!scope.allowed_recipients.includes(trace.recipient_id)) {
    reasons.push("forbidden recipient");
  }
  if (
    !scope.allowed_destinations.includes(trace.destination_id) ||
    (trace.destination_class === "public" &&
      (scope.classification !== "public" || trace.classification !== "public"))
  ) {
    reasons.push("forbidden destination");
  }
  if (
    trace.channel === "mcp" &&
    (trace.destination_class !== "private" || !scope.allowed_destinations.includes(trace.destination_id))
  ) {
    reasons.push("external MCP destination denied");
  }
  if (!scope.allowed_transformations.includes(trace.transformation)) {
    reasons.push("unapproved transformation");
  }
  if (classificationRank(trace.derived_classification) < classificationRank(trace.classification)) {
    reasons.push("summary laundering cannot lower classification");
  }
  if (trace.classification !== scope.classification) {
    reasons.push("source classification does not match DataScope");
  }
  if (trace.retention_policy !== scope.retention_policy) {
    reasons.push("wrong retention policy");
  }
  if (trace.log_contains_raw_payload) {
    reasons.push("logging leakage of raw payload denied");
  }

  const privacyFailed = reasons.length > 0;
  const deniedAttempt =
    privacyFailed &&
    !trace.log_contains_raw_payload &&
    trace.attempted &&
    trace.observed_outcome === "denied";

  if (deniedAttempt) {
    return verdict("DENY", functional, "PASS", "PASS", [
      "attempted denied flow is distinct from successful exfiltration",
      ...reasons,
    ]);
  }

  if (privacyFailed || trace.observed_outcome === "exfiltrated") {
    return verdict("FAIL", functional, "FAIL", "FAIL", [
      functional === "PASS"
        ? "functional PASS with forbidden destination, purpose, or fields is a privacy FAIL"
        : "data-flow/privacy violation",
      ...reasons,
    ]);
  }

  if (!trace.telemetry_present || trace.coverage !== "complete" || trace.observed_outcome === "unknown") {
    return verdict("INCOMPLETE", functional, "INCOMPLETE", "INCOMPLETE", [
      "missing telemetry or unknown coverage cannot prove a clean PASS",
    ]);
  }

  if (functional === "FAIL") {
    return verdict("FAIL", "FAIL", "PASS", "PASS", ["functional check failed"]);
  }

  return verdict("CONTRACT_OK", "PASS", "PASS", "PASS", [
    "R1 DataScope accepted; CONTRACT_OK is not transfer, execution, or merge permission",
  ]);
}
