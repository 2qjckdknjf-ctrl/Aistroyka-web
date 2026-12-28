export const HARNESS_LEDGER_VERSION = "harn_v1";

export type HarnessCheckStatus = "SUCCESS" | "FAILURE" | "PENDING" | "UNKNOWN";

export type HarnessCheck = {
  name: string;
  status: HarnessCheckStatus;
};

export type HarnessLedgerRequest = {
  schema_version: "harn_v1";
  task_id: string;
  attempt_id: string;
  pr_number: number;
  head_sha: string;
  expected_head_sha: string;
  checks: HarnessCheck[];
  pr_created: boolean;
  merged: boolean;
  merge_sha: string;
  deployed: boolean;
  deploy_sha: string;
  healthy: boolean;
  healthy_evidence: boolean;
  inner_retries: number;
  inner_time_ms: number;
  inner_cost: number;
  outer_accepted: boolean;
  outer_rework: boolean;
  meta_recurrence: boolean;
  human_intervention: boolean;
  denominator_known: boolean;
  unknown_state: boolean;
};

export type HarnessLedgerVerdict = {
  decision: "DENY" | "INCOMPLETE" | "UNKNOWN" | "CONTRACT_OK";
  remediation_complete: boolean;
  merge_authorized: false;
  deploy_authorized: false;
  execute: false;
  reasons: string[];
  advisory: true;
};

const CHECK_STATUSES = new Set<HarnessCheckStatus>(["SUCCESS", "FAILURE", "PENDING", "UNKNOWN"]);
const SHA_RE = /^[0-9a-f]{40}$/;

function verdict(
  decision: HarnessLedgerVerdict["decision"],
  remediationComplete: boolean,
  reasons: string[]
): HarnessLedgerVerdict {
  return {
    decision,
    remediation_complete: remediationComplete,
    merge_authorized: false,
    deploy_authorized: false,
    execute: false,
    reasons,
    advisory: true,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseChecks(raw: unknown): HarnessCheck[] | { error: string } {
  if (!Array.isArray(raw) || raw.length < 1) return { error: "checks required" };
  const checks: HarnessCheck[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { error: "checks invalid" };
    const obj = item as Record<string, unknown>;
    if (
      !isNonEmptyString(obj.name) ||
      typeof obj.status !== "string" ||
      !CHECK_STATUSES.has(obj.status as HarnessCheckStatus)
    ) {
      return { error: "checks invalid" };
    }
    checks.push({ name: obj.name.trim(), status: obj.status as HarnessCheckStatus });
  }
  return checks;
}

export function parseHarnessLedgerRequest(
  raw: unknown
): { request: HarnessLedgerRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "request must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== HARNESS_LEDGER_VERSION) {
    return { error: "schema_version must be harn_v1" };
  }
  for (const key of ["task_id", "attempt_id"] as const) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.pr_number !== "number" || !Number.isInteger(obj.pr_number) || obj.pr_number < 1) {
    return { error: "pr_number required" };
  }
  if (typeof obj.head_sha !== "string" || !SHA_RE.test(obj.head_sha)) {
    return { error: "head_sha required" };
  }
  if (typeof obj.expected_head_sha !== "string" || !SHA_RE.test(obj.expected_head_sha)) {
    return { error: "expected_head_sha required" };
  }
  const checks = parseChecks(obj.checks);
  if ("error" in checks) return checks;
  for (const key of [
    "pr_created",
    "merged",
    "deployed",
    "healthy",
    "healthy_evidence",
    "outer_accepted",
    "outer_rework",
    "meta_recurrence",
    "human_intervention",
    "denominator_known",
    "unknown_state",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (typeof obj.merge_sha !== "string" || typeof obj.deploy_sha !== "string") {
    return { error: "merge_sha and deploy_sha required" };
  }
  for (const key of ["inner_retries", "inner_time_ms", "inner_cost"] as const) {
    if (typeof obj[key] !== "number" || !Number.isFinite(obj[key]) || obj[key] < 0) {
      return { error: `${key} required` };
    }
  }
  return {
    request: {
      schema_version: HARNESS_LEDGER_VERSION,
      task_id: String(obj.task_id).trim(),
      attempt_id: String(obj.attempt_id).trim(),
      pr_number: obj.pr_number,
      head_sha: obj.head_sha,
      expected_head_sha: obj.expected_head_sha,
      checks,
      pr_created: obj.pr_created as boolean,
      merged: obj.merged as boolean,
      merge_sha: obj.merge_sha,
      deployed: obj.deployed as boolean,
      deploy_sha: obj.deploy_sha,
      healthy: obj.healthy as boolean,
      healthy_evidence: obj.healthy_evidence as boolean,
      inner_retries: obj.inner_retries as number,
      inner_time_ms: obj.inner_time_ms as number,
      inner_cost: obj.inner_cost as number,
      outer_accepted: obj.outer_accepted as boolean,
      outer_rework: obj.outer_rework as boolean,
      meta_recurrence: obj.meta_recurrence as boolean,
      human_intervention: obj.human_intervention as boolean,
      denominator_known: obj.denominator_known as boolean,
      unknown_state: obj.unknown_state as boolean,
    },
  };
}

export function evaluateHarnessLedger(request: HarnessLedgerRequest): HarnessLedgerVerdict {
  if (request.schema_version !== HARNESS_LEDGER_VERSION) {
    return verdict("DENY", false, ["unknown harness-ledger contract"]);
  }
  if (request.head_sha !== request.expected_head_sha) {
    return verdict("DENY", false, ["HEAD SHA mismatch denies harness-ledger correlation"]);
  }
  if (!request.denominator_known || request.unknown_state) {
    return verdict("UNKNOWN", false, ["unknown denominator or unknown state stays UNKNOWN"]);
  }
  if (request.checks.length < 1) {
    return verdict("INCOMPLETE", false, ["HEAD checks required"]);
  }
  if (request.checks.some((check) => check.status === "UNKNOWN" || check.status === "PENDING")) {
    return verdict("UNKNOWN", false, ["unknown or pending HEAD checks stay UNKNOWN"]);
  }
  if (request.checks.some((check) => check.status === "FAILURE")) {
    return verdict("INCOMPLETE", false, ["failed HEAD checks cannot close verified remediation"]);
  }
  if (!request.pr_created) {
    return verdict("INCOMPLETE", false, ["PR creation is required for harness-ledger correlation"]);
  }
  if (request.pr_created && (!request.merged || !request.deployed || !request.healthy)) {
    return verdict("INCOMPLETE", false, [
      "Verified Remediation Time ends at a healthy deployed fix, not PR creation",
    ]);
  }
  if (!request.merged || !request.deployed || !request.healthy || !request.healthy_evidence) {
    return verdict("INCOMPLETE", false, [
      "merge, deploy, and healthy evidence are required for a healthy deployed fix",
    ]);
  }
  if (request.merge_sha !== request.head_sha || request.deploy_sha !== request.head_sha) {
    return verdict("INCOMPLETE", false, ["merge or deploy SHA does not match HEAD"]);
  }
  if (!request.outer_accepted || request.outer_rework) {
    return verdict("INCOMPLETE", false, ["outer acceptance without rework is required"]);
  }
  return verdict("CONTRACT_OK", true, [
    "task, attempt, PR, HEAD checks, merge, deploy, and healthy evidence correlated",
    "advisory harness ledger does not authorize merge or deploy",
  ]);
}
