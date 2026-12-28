export const REPORTING_SNAPSHOT_VERSION = "obs_v1";

export type ReportingSource = "offline" | "live";

export type MetricValue = number | "unavailable";

export type ReportingSnapshotRequest = {
  schema_version: string;
  source: ReportingSource;
  coverage_fresh: number;
  coverage_missing: number;
  coverage_stale: number;
  findings_open: number;
  findings_reopened: number;
  audit_gaps: number;
  latency_samples_ms: number[];
  incidents_recurring: number;
  incidents_total: number;
  verified_requirements: number;
  cost_total: number | null;
  cost_known: boolean;
  guard_false_positive: number;
  guard_false_negative: number;
  guard_adjudicated_total: number;
  autonomy_raise_requested: boolean;
};

export type ReportingSnapshot = {
  source: ReportingSource;
  coverage_fresh: number;
  coverage_missing: number;
  coverage_stale: number;
  coverage_total: number;
  coverage_percent: MetricValue;
  findings_open: number;
  findings_reopened: number;
  audit_gaps: number;
  p50_latency_ms: MetricValue;
  p95_latency_ms: MetricValue;
  incident_recurrence: MetricValue;
  cost_per_verified_requirement: MetricValue;
  guard_false_positive_rate: MetricValue;
  guard_false_negative_rate: MetricValue;
  confidence_interval: "unavailable";
  autonomy_promoted: false;
  advisory: true;
  reasons: string[];
};

const SOURCES = new Set<ReportingSource>(["offline", "live"]);

const COUNT_KEYS = [
  "coverage_fresh",
  "coverage_missing",
  "coverage_stale",
  "findings_open",
  "findings_reopened",
  "audit_gaps",
  "incidents_recurring",
  "incidents_total",
  "verified_requirements",
  "guard_false_positive",
  "guard_false_negative",
  "guard_adjudicated_total",
] as const;

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function ratioOrUnavailable(numerator: number, denominator: number): MetricValue {
  if (denominator <= 0) return "unavailable";
  return numerator / denominator;
}

function percentile(samples: number[], percentileRank: number): MetricValue {
  if (samples.length < 1) return "unavailable";
  const sorted = [...samples].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((percentileRank / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

export function parseReportingSnapshotRequest(
  raw: unknown
): { request: ReportingSnapshotRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== REPORTING_SNAPSHOT_VERSION) {
    return { error: "schema_version must be obs_v1" };
  }
  if (!SOURCES.has(obj.source as ReportingSource)) return { error: "source invalid" };
  for (const key of COUNT_KEYS) {
    if (!isNonNegativeNumber(obj[key])) return { error: `${key} required` };
  }
  if (!Array.isArray(obj.latency_samples_ms) || obj.latency_samples_ms.some((item) => !isNonNegativeNumber(item))) {
    return { error: "latency_samples_ms required" };
  }
  if (typeof obj.cost_known !== "boolean") return { error: "cost_known required" };
  if (obj.cost_total !== null && !isNonNegativeNumber(obj.cost_total)) {
    return { error: "cost_total invalid" };
  }
  if (typeof obj.autonomy_raise_requested !== "boolean") {
    return { error: "autonomy_raise_requested required" };
  }
  return {
    request: {
      schema_version: REPORTING_SNAPSHOT_VERSION,
      source: obj.source as ReportingSource,
      coverage_fresh: obj.coverage_fresh as number,
      coverage_missing: obj.coverage_missing as number,
      coverage_stale: obj.coverage_stale as number,
      findings_open: obj.findings_open as number,
      findings_reopened: obj.findings_reopened as number,
      audit_gaps: obj.audit_gaps as number,
      latency_samples_ms: obj.latency_samples_ms as number[],
      incidents_recurring: obj.incidents_recurring as number,
      incidents_total: obj.incidents_total as number,
      verified_requirements: obj.verified_requirements as number,
      cost_total: obj.cost_total as number | null,
      cost_known: obj.cost_known as boolean,
      guard_false_positive: obj.guard_false_positive as number,
      guard_false_negative: obj.guard_false_negative as number,
      guard_adjudicated_total: obj.guard_adjudicated_total as number,
      autonomy_raise_requested: obj.autonomy_raise_requested as boolean,
    },
  };
}

export function evaluateReportingSnapshot(request: ReportingSnapshotRequest): ReportingSnapshot {
  const coverageTotal = request.coverage_fresh + request.coverage_missing + request.coverage_stale;
  const reasons: string[] = [];
  if (request.source === "offline") {
    reasons.push("offline eval is reported separately from live statistics");
  } else {
    reasons.push("live statistics are reported separately from offline eval");
  }
  if (request.autonomy_raise_requested) {
    reasons.push("successful low-risk tasks do not raise autonomy or permissions");
  }
  if (coverageTotal <= 0) reasons.push("empty coverage denominator is unavailable");
  if (request.verified_requirements <= 0) {
    reasons.push("empty verified-requirement denominator is unavailable");
  }
  if (!request.cost_known || request.cost_total === null) {
    reasons.push("unknown cost remains unavailable");
  }
  if (request.latency_samples_ms.length < 1) {
    reasons.push("missing latency samples are unavailable");
  }
  reasons.push("confidence interval remains unavailable without a frozen adjudicated baseline");

  const costPerVerified =
    request.cost_known && request.cost_total !== null
      ? ratioOrUnavailable(request.cost_total, request.verified_requirements)
      : "unavailable";

  return {
    source: request.source,
    coverage_fresh: request.coverage_fresh,
    coverage_missing: request.coverage_missing,
    coverage_stale: request.coverage_stale,
    coverage_total: coverageTotal,
    coverage_percent: ratioOrUnavailable(request.coverage_fresh, coverageTotal),
    findings_open: request.findings_open,
    findings_reopened: request.findings_reopened,
    audit_gaps: request.audit_gaps,
    p50_latency_ms: percentile(request.latency_samples_ms, 50),
    p95_latency_ms: percentile(request.latency_samples_ms, 95),
    incident_recurrence: ratioOrUnavailable(request.incidents_recurring, request.incidents_total),
    cost_per_verified_requirement: costPerVerified,
    guard_false_positive_rate: ratioOrUnavailable(
      request.guard_false_positive,
      request.guard_adjudicated_total
    ),
    guard_false_negative_rate: ratioOrUnavailable(
      request.guard_false_negative,
      request.guard_adjudicated_total
    ),
    confidence_interval: "unavailable",
    autonomy_promoted: false,
    advisory: true,
    reasons,
  };
}
