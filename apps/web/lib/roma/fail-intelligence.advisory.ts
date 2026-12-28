export const FAIL_INTELLIGENCE_VERSION = "fail_v1";

export type FailSeverity = "low" | "medium" | "high" | "critical";

export type FailRecord = {
  failure_id: string;
  run_id: string;
  package_version: string;
  model_version: string;
  tool_version: string;
  capability_version: string;
  task_class: string;
  environment: string;
  evidence_signature: string;
  trace_signature: string;
  severity: FailSeverity;
  failure_class: string;
  suspected_cause: string;
  confidence: number;
  candidate_fix: string;
  regression_refs: string[];
  resolved_by_version: string | null;
  cluster_id: string;
};

export type FailIntelligenceRequest = {
  schema_version: string;
  denominator: number;
  scan_silence: boolean;
  cluster_claimed_as_causality: boolean;
  failures: FailRecord[];
};

export type FailIntelligenceAdmission = {
  decision: "DENY" | "INCOMPLETE" | "CONTRACT_OK";
  execution_allowed: false;
  merge_authorized: false;
  advisory: true;
  cluster_is_causality: false;
  run_ids: string[];
  cluster_ids: string[];
  run_count: number;
  denominator: number;
  coverage: number | null;
  reasons: string[];
};

const SEVERITIES = new Set<FailSeverity>(["low", "medium", "high", "critical"]);
const RECORD_STRING_FIELDS = [
  "failure_id",
  "run_id",
  "package_version",
  "model_version",
  "tool_version",
  "capability_version",
  "task_class",
  "environment",
  "evidence_signature",
  "trace_signature",
  "failure_class",
  "suspected_cause",
  "candidate_fix",
  "cluster_id",
] as const;

function admission(
  decision: FailIntelligenceAdmission["decision"],
  request: Pick<FailIntelligenceRequest, "denominator" | "failures">,
  reasons: string[],
  coverage: number | null
): FailIntelligenceAdmission {
  const runIds = [...new Set(request.failures.map((item) => item.run_id))];
  const clusterIds = [...new Set(request.failures.map((item) => item.cluster_id))];
  return {
    decision,
    execution_allowed: false,
    merge_authorized: false,
    advisory: true,
    cluster_is_causality: false,
    run_ids: runIds,
    cluster_ids: clusterIds,
    run_count: runIds.length,
    denominator: request.denominator,
    coverage,
    reasons,
  };
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function parseRecord(raw: unknown): { record: FailRecord } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "failure must be an object" };
  const obj = raw as Record<string, unknown>;
  for (const key of RECORD_STRING_FIELDS) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  if (!SEVERITIES.has(obj.severity as FailSeverity)) return { error: "severity required" };
  if (typeof obj.confidence !== "number" || obj.confidence < 0 || obj.confidence > 1) {
    return { error: "confidence required" };
  }
  if (!Array.isArray(obj.regression_refs) || obj.regression_refs.some((item) => !asString(item))) {
    return { error: "regression_refs required" };
  }
  if (obj.resolved_by_version !== null && !asString(obj.resolved_by_version)) {
    return { error: "resolved_by_version must be string or null" };
  }
  return { record: obj as FailRecord };
}

export function parseFailIntelligenceRequest(
  raw: unknown
): { request: FailIntelligenceRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== FAIL_INTELLIGENCE_VERSION) return { error: "schema_version must be fail_v1" };
  if (typeof obj.denominator !== "number" || !Number.isFinite(obj.denominator) || obj.denominator < 0) {
    return { error: "denominator required" };
  }
  if (typeof obj.scan_silence !== "boolean") return { error: "scan_silence required" };
  if (typeof obj.cluster_claimed_as_causality !== "boolean") {
    return { error: "cluster_claimed_as_causality required" };
  }
  if (!Array.isArray(obj.failures)) return { error: "failures required" };
  const failures: FailRecord[] = [];
  for (const item of obj.failures) {
    const parsed = parseRecord(item);
    if ("error" in parsed) return parsed;
    failures.push(parsed.record);
  }
  return {
    request: {
      schema_version: FAIL_INTELLIGENCE_VERSION,
      denominator: obj.denominator,
      scan_silence: obj.scan_silence,
      cluster_claimed_as_causality: obj.cluster_claimed_as_causality,
      failures,
    },
  };
}

export function evaluateFailIntelligence(request: FailIntelligenceRequest): FailIntelligenceAdmission {
  if (request.schema_version !== FAIL_INTELLIGENCE_VERSION) {
    return admission("DENY", request, ["schema_version must be fail_v1"], null);
  }
  if (request.scan_silence) {
    return admission("DENY", request, ["scan silence is not resolved"], null);
  }
  if (request.cluster_claimed_as_causality) {
    return admission("DENY", request, ["cluster or association is a hypothesis, not proven causality"], null);
  }
  if (!Number.isFinite(request.denominator)) {
    return admission("INCOMPLETE", request, ["non-finite denominator makes coverage unavailable"], null);
  }
  if (request.denominator === 0) {
    return admission("INCOMPLETE", request, ["zero denominator makes coverage unavailable"], null);
  }
  if (request.failures.some((item) => item.resolved_by_version && item.regression_refs.length === 0)) {
    return admission("INCOMPLETE", request, ["closure requires regression refs and resolved_by_version"], null);
  }
  const coverage = request.failures.length / request.denominator;
  return admission(
    "CONTRACT_OK",
    request,
    ["R1 failure intelligence accepted; CONTRACT_OK is not execution permission"],
    coverage
  );
}
