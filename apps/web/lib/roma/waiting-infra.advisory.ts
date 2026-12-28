export const WAITING_INFRA_VERSION = "wi_v1";

export type InfraTaskStatus =
  | "READY"
  | "RUNNING"
  | "WAITING_CI"
  | "WAITING_APPROVAL"
  | "WAITING_INFRASTRUCTURE"
  | "FAILED"
  | "UNKNOWN"
  | "BLOCKED";

export type CheckStatus = "SUCCESS" | "FAILURE" | "PENDING" | "UNKNOWN";

export type WaitingInfraCheckResult = {
  name: string;
  status: CheckStatus;
};

export type WaitingInfraRequest = {
  schema_version: "wi_v1";
  task_id: string;
  tenant_id: string;
  expected_tenant_id: string;
  current_status: InfraTaskStatus;
  source: string;
  expected_source: string;
  source_authenticated: boolean;
  head_sha: string;
  expected_head_sha: string;
  check_name: string;
  expected_check: string;
  event_digest: string;
  expected_event_digest: string;
  incident_confirmed: boolean;
  incident_correlated: boolean;
  status_page_claim: boolean;
  test_failed: boolean;
  provider_recovered: boolean;
  required_checks: string[];
  check_results: WaitingInfraCheckResult[];
};

export type WaitingInfraVerdict = {
  decision: "DENY" | "UNKNOWN" | "CONTRACT_OK";
  next_status: InfraTaskStatus;
  pass: false;
  merge_authorized: false;
  execute: false;
  worker_started: false;
  requeued_checks: string[];
  reasons: string[];
  advisory: true;
};

const STATUSES = new Set<InfraTaskStatus>([
  "READY",
  "RUNNING",
  "WAITING_CI",
  "WAITING_APPROVAL",
  "WAITING_INFRASTRUCTURE",
  "FAILED",
  "UNKNOWN",
  "BLOCKED",
]);
const HOLD_STATUSES = new Set<InfraTaskStatus>(["BLOCKED", "WAITING_APPROVAL"]);
const CHECK_STATUSES = new Set<CheckStatus>(["SUCCESS", "FAILURE", "PENDING", "UNKNOWN"]);
const SHA_RE = /^[0-9a-f]{40}$/;
const DIGEST_RE = /^sha256:[A-Za-z0-9._:-]{8,}$/;

function verdict(
  decision: WaitingInfraVerdict["decision"],
  nextStatus: InfraTaskStatus,
  reasons: string[],
  requeuedChecks: string[] = []
): WaitingInfraVerdict {
  return {
    decision,
    next_status: nextStatus,
    pass: false,
    merge_authorized: false,
    execute: false,
    worker_started: false,
    requeued_checks: requeuedChecks,
    reasons,
    advisory: true,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length < 1) return null;
  if (value.some((item) => !isNonEmptyString(item))) return null;
  return value.map((item) => item.trim());
}

function parseCheckResults(raw: unknown): WaitingInfraCheckResult[] | { error: string } {
  if (!Array.isArray(raw)) return { error: "check_results required" };
  const results: WaitingInfraCheckResult[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { error: "check_results invalid" };
    }
    const obj = item as Record<string, unknown>;
    if (!isNonEmptyString(obj.name) || typeof obj.status !== "string" || !CHECK_STATUSES.has(obj.status as CheckStatus)) {
      return { error: "check_results invalid" };
    }
    results.push({ name: obj.name.trim(), status: obj.status as CheckStatus });
  }
  return results;
}

export function parseWaitingInfraRequest(
  raw: unknown
): { request: WaitingInfraRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "request must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== WAITING_INFRA_VERSION) {
    return { error: "schema_version must be wi_v1" };
  }
  for (const key of [
    "task_id",
    "tenant_id",
    "expected_tenant_id",
    "source",
    "expected_source",
    "check_name",
    "expected_check",
    "event_digest",
    "expected_event_digest",
  ] as const) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.current_status !== "string" || !STATUSES.has(obj.current_status as InfraTaskStatus)) {
    return { error: "current_status invalid" };
  }
  if (typeof obj.head_sha !== "string" || !SHA_RE.test(obj.head_sha)) {
    return { error: "head_sha required" };
  }
  if (typeof obj.expected_head_sha !== "string" || !SHA_RE.test(obj.expected_head_sha)) {
    return { error: "expected_head_sha required" };
  }
  if (!DIGEST_RE.test(String(obj.event_digest)) || !DIGEST_RE.test(String(obj.expected_event_digest))) {
    return { error: "event digest required" };
  }
  for (const key of [
    "source_authenticated",
    "incident_confirmed",
    "incident_correlated",
    "status_page_claim",
    "test_failed",
    "provider_recovered",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  const requiredChecks = asStringArray(obj.required_checks);
  if (!requiredChecks) return { error: "required_checks required" };
  const checkResults = parseCheckResults(obj.check_results);
  if ("error" in checkResults) return checkResults;
  return {
    request: {
      schema_version: WAITING_INFRA_VERSION,
      task_id: String(obj.task_id).trim(),
      tenant_id: String(obj.tenant_id).trim(),
      expected_tenant_id: String(obj.expected_tenant_id).trim(),
      current_status: obj.current_status as InfraTaskStatus,
      source: String(obj.source).trim(),
      expected_source: String(obj.expected_source).trim(),
      source_authenticated: obj.source_authenticated as boolean,
      head_sha: obj.head_sha,
      expected_head_sha: obj.expected_head_sha,
      check_name: String(obj.check_name).trim(),
      expected_check: String(obj.expected_check).trim(),
      event_digest: String(obj.event_digest).trim(),
      expected_event_digest: String(obj.expected_event_digest).trim(),
      incident_confirmed: obj.incident_confirmed as boolean,
      incident_correlated: obj.incident_correlated as boolean,
      status_page_claim: obj.status_page_claim as boolean,
      test_failed: obj.test_failed as boolean,
      provider_recovered: obj.provider_recovered as boolean,
      required_checks: requiredChecks,
      check_results: checkResults,
    },
  };
}

export function evaluateWaitingInfra(request: WaitingInfraRequest): WaitingInfraVerdict {
  if (request.schema_version !== WAITING_INFRA_VERSION) {
    return verdict("DENY", request.current_status, ["unknown waiting-infra contract"]);
  }
  if (!request.source_authenticated) {
    return verdict("DENY", request.current_status, ["unauthenticated source cannot park a task"]);
  }
  if (request.source !== request.expected_source) {
    return verdict("DENY", request.current_status, ["source mismatch denies waiting classification"]);
  }
  if (request.tenant_id !== request.expected_tenant_id) {
    return verdict("DENY", request.current_status, ["tenant mismatch denies waiting classification"]);
  }
  if (request.head_sha !== request.expected_head_sha) {
    return verdict("DENY", request.current_status, ["HEAD SHA mismatch denies waiting classification"]);
  }
  if (request.event_digest !== request.expected_event_digest) {
    return verdict("DENY", request.current_status, ["event digest mismatch denies waiting classification"]);
  }
  if (request.check_name !== request.expected_check) {
    return verdict("DENY", request.current_status, ["check name mismatch denies waiting classification"]);
  }

  if (request.test_failed) {
    return verdict("DENY", "FAILED", [
      "actual failing test is not excused by a provider status page",
    ]);
  }

  if (request.provider_recovered) {
    if (request.current_status !== "WAITING_INFRASTRUCTURE") {
      return verdict("UNKNOWN", request.current_status, [
        "provider recovery without WAITING_INFRASTRUCTURE stays unknown",
      ]);
    }
    if (request.required_checks.length < 1) {
      return verdict("UNKNOWN", "UNKNOWN", ["recovery cannot PASS without required checks"]);
    }
    return verdict(
      "CONTRACT_OK",
      "WAITING_CI",
      [
        "provider recovery requeues required checks",
        "provider recovery does not grant PASS or merge",
      ],
      [...request.required_checks]
    );
  }

  if (HOLD_STATUSES.has(request.current_status)) {
    return verdict("UNKNOWN", request.current_status, [
      "blocked or approval wait is not replaced by infrastructure waiting classification",
    ]);
  }

  if (request.incident_confirmed && request.incident_correlated) {
    return verdict("CONTRACT_OK", "WAITING_INFRASTRUCTURE", [
      "confirmed correlated incident parks the task in WAITING_INFRASTRUCTURE",
      "advisory waiting classification; product authorization unchanged",
    ]);
  }

  if (request.status_page_claim || request.incident_confirmed || request.incident_correlated) {
    return verdict("UNKNOWN", "UNKNOWN", [
      "unproven incident stays UNKNOWN and does not enter WAITING_INFRASTRUCTURE",
    ]);
  }

  return verdict("UNKNOWN", "UNKNOWN", ["no confirmed correlated incident"]);
}
