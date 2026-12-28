export const EXECUTION_TRACE_VERSION = "tr_v1";

export type TraceOutcome = "ok" | "cancelled" | "denied" | "error";
export type TraceDecision = "DENY" | "BLOCKED" | "INCOMPLETE" | "CONTRACT_OK";

export type TraceSpan = {
  span_id: string;
  parent_span_id: string;
  name: string;
  outcome: TraceOutcome;
  retry_of: string;
  sequence: number;
  attributes: Record<string, string>;
  export_payload: string;
};

export type ExecutionTraceRequest = {
  schema_version: string;
  execution_id: string;
  task_id: string;
  agent_id: string;
  tenant_id: string;
  provider_model_version: string;
  capability_tool_version: string;
  environment: string;
  started_at: string;
  ended_at: string;
  duration_ms: number;
  outcome: TraceOutcome;
  usage_tokens: number;
  cost_amount: number | null;
  cost_currency: string;
  cost_source: string;
  roma_project_id: string;
  roma_requirement_id: string;
  roma_risk_level: string;
  roma_autonomy_level: string;
  roma_environment: string;
  roma_capability_digest: string;
  roma_approval_id: string;
  roma_policy_decision: string;
  roma_evidence_id: string;
  roma_policy_revision: string;
  spans: TraceSpan[];
  export_attributes: Record<string, string>;
  export_allowlist: string[];
  metric_labels: string[];
  include_prompt: boolean;
  include_tool_payload: boolean;
  include_credentials: boolean;
  include_pii: boolean;
  canary_value: string;
  exported_text: string;
  sampled: boolean;
  loss_detected: boolean;
  security_audit_sampled: boolean;
  collector_available: boolean;
  retry_bounded: boolean;
  backpressure_applied: boolean;
  privileged: boolean;
  mandatory_audit_available: boolean;
  native_otel_supported: boolean;
  claimed_ready_without_otel: boolean;
};

export type ExecutionTraceVerdict = {
  decision: TraceDecision;
  export_authorized: false;
  execute: false;
  advisory: true;
  reconstructed_sequence: string[];
  reasons: string[];
};

const OUTCOMES = new Set<TraceOutcome>(["ok", "cancelled", "denied", "error"]);
const HIGH_CARDINALITY = [
  "execution_id",
  "task_id",
  "agent_id",
  "span_id",
  "roma.evidence_id",
  "roma.approval_id",
];
const REQUIRED_ROMA = [
  "roma.project_id",
  "roma.requirement_id",
  "roma.risk_level",
  "roma.autonomy_level",
  "roma.environment",
  "roma.capability_digest",
  "roma.approval_id",
  "roma.policy_decision",
  "roma.evidence_id",
  "roma.policy_revision",
] as const;

const STRING_KEYS = [
  "execution_id",
  "task_id",
  "agent_id",
  "tenant_id",
  "provider_model_version",
  "capability_tool_version",
  "environment",
  "started_at",
  "ended_at",
  "cost_currency",
  "cost_source",
  "roma_project_id",
  "roma_requirement_id",
  "roma_risk_level",
  "roma_autonomy_level",
  "roma_environment",
  "roma_capability_digest",
  "roma_approval_id",
  "roma_policy_decision",
  "roma_evidence_id",
  "roma_policy_revision",
  "canary_value",
  "exported_text",
] as const;

const REQUIRED_NONEMPTY_STRINGS = STRING_KEYS.filter(
  (key) => key !== "canary_value" && key !== "exported_text"
);

const BOOLEAN_KEYS = [
  "include_prompt",
  "include_tool_payload",
  "include_credentials",
  "include_pii",
  "sampled",
  "loss_detected",
  "security_audit_sampled",
  "collector_available",
  "retry_bounded",
  "backpressure_applied",
  "privileged",
  "mandatory_audit_available",
  "native_otel_supported",
  "claimed_ready_without_otel",
] as const;

function verdict(
  decision: TraceDecision,
  reasons: string[],
  reconstructed: string[] = []
): ExecutionTraceVerdict {
  return {
    decision,
    export_authorized: false,
    execute: false,
    advisory: true,
    reconstructed_sequence: reconstructed,
    reasons,
  };
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    return null;
  }
  return value.map((item) => item.trim());
}

function asStringRecord(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (typeof item !== "string") return null;
    out[key] = item;
  }
  return out;
}

function parseSpan(raw: unknown): TraceSpan | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "span must be an object" };
  const obj = raw as Record<string, unknown>;
  if (typeof obj.span_id !== "string" || !obj.span_id.trim()) return { error: "span_id required" };
  if (typeof obj.parent_span_id !== "string") return { error: "parent_span_id required" };
  if (typeof obj.name !== "string" || !obj.name.trim()) return { error: "span name required" };
  if (!OUTCOMES.has(obj.outcome as TraceOutcome)) return { error: "span outcome invalid" };
  if (typeof obj.retry_of !== "string") return { error: "retry_of required" };
  if (typeof obj.sequence !== "number" || !Number.isInteger(obj.sequence) || obj.sequence < 1) {
    return { error: "span sequence required" };
  }
  const attributes = asStringRecord(obj.attributes);
  if (!attributes) return { error: "span attributes required" };
  if (typeof obj.export_payload !== "string") return { error: "export_payload required" };
  return {
    span_id: obj.span_id.trim(),
    parent_span_id: obj.parent_span_id.trim(),
    name: obj.name.trim(),
    outcome: obj.outcome as TraceOutcome,
    retry_of: obj.retry_of.trim(),
    sequence: obj.sequence,
    attributes,
    export_payload: obj.export_payload,
  };
}

export function parseExecutionTraceRequest(
  raw: unknown
): { request: ExecutionTraceRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== EXECUTION_TRACE_VERSION) return { error: "schema_version must be tr_v1" };
  for (const key of STRING_KEYS) {
    if (typeof obj[key] !== "string") return { error: `${key} required` };
  }
  for (const key of REQUIRED_NONEMPTY_STRINGS) {
    if (!String(obj[key]).trim()) return { error: `${key} required` };
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (!OUTCOMES.has(obj.outcome as TraceOutcome)) return { error: "outcome invalid" };
  if (typeof obj.duration_ms !== "number" || !Number.isFinite(obj.duration_ms) || obj.duration_ms < 0) {
    return { error: "duration_ms required" };
  }
  if (typeof obj.usage_tokens !== "number" || !Number.isFinite(obj.usage_tokens) || obj.usage_tokens < 0) {
    return { error: "usage_tokens required" };
  }
  if (obj.cost_amount !== null && (typeof obj.cost_amount !== "number" || !Number.isFinite(obj.cost_amount))) {
    return { error: "cost_amount must be a number or null" };
  }
  const exportAllowlist = asStringArray(obj.export_allowlist);
  const metricLabels = asStringArray(obj.metric_labels);
  const exportAttributes = asStringRecord(obj.export_attributes);
  if (!exportAllowlist) return { error: "export_allowlist required" };
  if (!metricLabels) return { error: "metric_labels required" };
  if (!exportAttributes) return { error: "export_attributes required" };
  if (!Array.isArray(obj.spans) || obj.spans.length === 0) return { error: "spans required" };
  const spans: TraceSpan[] = [];
  for (const item of obj.spans) {
    const span = parseSpan(item);
    if ("error" in span) return span;
    spans.push(span);
  }

  return {
    request: {
      schema_version: EXECUTION_TRACE_VERSION,
      execution_id: String(obj.execution_id).trim(),
      task_id: String(obj.task_id).trim(),
      agent_id: String(obj.agent_id).trim(),
      tenant_id: String(obj.tenant_id).trim(),
      provider_model_version: String(obj.provider_model_version).trim(),
      capability_tool_version: String(obj.capability_tool_version).trim(),
      environment: String(obj.environment).trim(),
      started_at: String(obj.started_at).trim(),
      ended_at: String(obj.ended_at).trim(),
      duration_ms: obj.duration_ms,
      outcome: obj.outcome as TraceOutcome,
      usage_tokens: obj.usage_tokens,
      cost_amount: obj.cost_amount as number | null,
      cost_currency: String(obj.cost_currency).trim(),
      cost_source: String(obj.cost_source).trim(),
      roma_project_id: String(obj.roma_project_id).trim(),
      roma_requirement_id: String(obj.roma_requirement_id).trim(),
      roma_risk_level: String(obj.roma_risk_level).trim(),
      roma_autonomy_level: String(obj.roma_autonomy_level).trim(),
      roma_environment: String(obj.roma_environment).trim(),
      roma_capability_digest: String(obj.roma_capability_digest).trim(),
      roma_approval_id: String(obj.roma_approval_id).trim(),
      roma_policy_decision: String(obj.roma_policy_decision).trim(),
      roma_evidence_id: String(obj.roma_evidence_id).trim(),
      roma_policy_revision: String(obj.roma_policy_revision).trim(),
      spans,
      export_attributes: exportAttributes,
      export_allowlist: exportAllowlist,
      metric_labels: metricLabels,
      include_prompt: obj.include_prompt as boolean,
      include_tool_payload: obj.include_tool_payload as boolean,
      include_credentials: obj.include_credentials as boolean,
      include_pii: obj.include_pii as boolean,
      canary_value: String(obj.canary_value),
      exported_text: String(obj.exported_text),
      sampled: obj.sampled as boolean,
      loss_detected: obj.loss_detected as boolean,
      security_audit_sampled: obj.security_audit_sampled as boolean,
      collector_available: obj.collector_available as boolean,
      retry_bounded: obj.retry_bounded as boolean,
      backpressure_applied: obj.backpressure_applied as boolean,
      privileged: obj.privileged as boolean,
      mandatory_audit_available: obj.mandatory_audit_available as boolean,
      native_otel_supported: obj.native_otel_supported as boolean,
      claimed_ready_without_otel: obj.claimed_ready_without_otel as boolean,
    },
  };
}

function missingTraceIdentity(request: ExecutionTraceRequest): string | null {
  for (const key of REQUIRED_NONEMPTY_STRINGS) {
    if (!request[key].trim()) return key;
  }
  return null;
}

function canaryPresent(request: ExecutionTraceRequest): boolean {
  const canary = request.canary_value;
  if (!canary) return false;
  if (request.exported_text.includes(canary)) return true;
  if (Object.values(request.export_attributes).some((value) => value.includes(canary))) return true;
  return request.spans.some(
    (span) =>
      span.export_payload.includes(canary) ||
      Object.values(span.attributes).some((value) => value.includes(canary))
  );
}

function romaAttributes(request: ExecutionTraceRequest): Record<(typeof REQUIRED_ROMA)[number], string> {
  return {
    "roma.project_id": request.roma_project_id,
    "roma.requirement_id": request.roma_requirement_id,
    "roma.risk_level": request.roma_risk_level,
    "roma.autonomy_level": request.roma_autonomy_level,
    "roma.environment": request.roma_environment,
    "roma.capability_digest": request.roma_capability_digest,
    "roma.approval_id": request.roma_approval_id,
    "roma.policy_decision": request.roma_policy_decision,
    "roma.evidence_id": request.roma_evidence_id,
    "roma.policy_revision": request.roma_policy_revision,
  };
}

export function evaluateExecutionTrace(request: ExecutionTraceRequest): ExecutionTraceVerdict {
  if (request.schema_version !== EXECUTION_TRACE_VERSION) {
    return verdict("DENY", ["unknown execution trace contract"]);
  }
  const missingIdentity = missingTraceIdentity(request);
  if (missingIdentity) {
    return verdict("INCOMPLETE", [`missing ${missingIdentity}`]);
  }
  if (request.claimed_ready_without_otel && !request.native_otel_supported) {
    return verdict("DENY", ["missing native OTel is not a ready integration"]);
  }
  if (request.privileged && !request.mandatory_audit_available) {
    return verdict("BLOCKED", ["privileged action follows fail-closed policy when durable audit is unavailable"]);
  }
  if (!request.collector_available) {
    return verdict("BLOCKED", ["collector outage"]);
  }
  if (request.security_audit_sampled) {
    return verdict("DENY", ["security audit events do not depend on sampling"]);
  }
  if (
    request.include_prompt ||
    request.include_tool_payload ||
    request.include_credentials ||
    request.include_pii
  ) {
    return verdict("DENY", ["prompt, tool payload, credentials, and PII are not exported by default"]);
  }
  if (canaryPresent(request)) {
    return verdict("DENY", ["secret canary values must be absent from export"]);
  }

  const required = romaAttributes(request);
  for (const key of REQUIRED_ROMA) {
    if (!required[key]) return verdict("INCOMPLETE", [`missing ${key}`]);
    if (request.export_attributes[key] !== required[key]) {
      return verdict("INCOMPLETE", [`exported ${key} must match the trace`]);
    }
  }
  for (const key of Object.keys(request.export_attributes)) {
    if (!request.export_allowlist.includes(key)) {
      return verdict("DENY", ["export attributes must be allowlisted"]);
    }
  }
  if (request.metric_labels.some((label) => HIGH_CARDINALITY.includes(label))) {
    return verdict("DENY", ["high-cardinality IDs stay in traces, not metric labels"]);
  }
  if (request.cost_amount === 0 && request.cost_source === "unknown") {
    return verdict("DENY", ["unknown cost is null, not 0"]);
  }
  if (!request.retry_bounded) {
    return verdict("DENY", ["retry must be bounded"]);
  }
  if (request.sampled || request.loss_detected) {
    return verdict("INCOMPLETE", ["loss or sampling marks incomplete evidence"]);
  }

  const ordered = [...request.spans].sort((a, b) => a.sequence - b.sequence);
  const sequences = ordered.map((span) => span.sequence);
  if (new Set(sequences).size !== sequences.length) {
    return verdict("INCOMPLETE", ["span sequence is not unique"]);
  }
  for (let index = 0; index < ordered.length; index += 1) {
    if (ordered[index].sequence !== index + 1) {
      return verdict("INCOMPLETE", ["trace sequence has a gap"]);
    }
  }
  const ids = new Set(ordered.map((span) => span.span_id));
  for (const span of ordered) {
    if (span.parent_span_id && !ids.has(span.parent_span_id)) {
      return verdict("INCOMPLETE", ["parent span missing"]);
    }
    if (span.retry_of) {
      const original = ordered.find((item) => item.span_id === span.retry_of);
      if (!original) return verdict("INCOMPLETE", ["retry target missing"]);
      if (original.attributes.execution_id !== span.attributes.execution_id) {
        return verdict("INCOMPLETE", ["propagated IDs must survive retry"]);
      }
      if (span.attributes.execution_id !== request.execution_id) {
        return verdict("INCOMPLETE", ["propagated IDs must survive retry"]);
      }
    }
    if (span.attributes.tenant_id && span.attributes.tenant_id !== request.tenant_id) {
      return verdict("DENY", ["tenant isolation required"]);
    }
  }

  const outcomes = new Set(ordered.map((span) => span.outcome));
  if (outcomes.has("cancelled") && outcomes.has("denied") && request.outcome === "ok") {
    return verdict("INCOMPLETE", ["cancelled, denied, and error outcomes must remain distinguishable"]);
  }
  if (!outcomes.has(request.outcome) && request.outcome !== "ok") {
    return verdict("INCOMPLETE", ["cancelled, denied, and error outcomes must remain distinguishable"]);
  }

  return verdict(
    "CONTRACT_OK",
    ["advisory execution-trace contract matched; export and execution remain denied"],
    ordered.map((span) => span.name)
  );
}
