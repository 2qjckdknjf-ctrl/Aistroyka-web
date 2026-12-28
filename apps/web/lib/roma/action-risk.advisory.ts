export const ACTION_RISK_VERSION = "ar_v1";

export type ActionRiskClass = "R0" | "R1" | "R2" | "R3" | "R4" | "R5" | "UNKNOWN";

export type ActionRiskDecision = "DENY" | "ESCALATE" | "ADVISORY_OK";

export type ActionSurface =
  | "repo_read"
  | "unit_test"
  | "branch_write"
  | "draft_pr"
  | "docs"
  | "external_mcp_write"
  | "staging_migration"
  | "protected_merge"
  | "production_deploy"
  | "production_migration"
  | "security_policy"
  | "disable_audit"
  | "disable_rls"
  | "unknown";

export type ActionRiskRequest = {
  schema_version: string;
  action_id: string;
  claimed_risk: ActionRiskClass;
  surface: ActionSurface;
  environment: "local" | "staging" | "preprod" | "production";
  executes_code: boolean;
  mutates_production: boolean;
  changes_policy: boolean;
  executor_policy_change: boolean;
  tool_digest: string;
  expected_tool_digest: string;
  args_digest: string;
  plan_revision: string;
  resource_id: string;
};

export type ActionApproval = {
  approval_id: string;
  action_id: string;
  args_digest: string;
  plan_revision: string;
  resource_id: string;
  environment: string;
  approver_id: string;
  policy_revision: string;
  budget_digest: string;
  expires_at_ms: number;
  used: boolean;
  strong_auth: boolean;
  owner_approval: boolean;
};

export type ActionRiskContext = {
  now_ms: number;
  policy_revision: string;
  budget_digest: string;
};

export type ActionRiskVerdict = {
  classified_risk: ActionRiskClass;
  decision: ActionRiskDecision;
  execute: false;
  reasons: string[];
  advisory: true;
};

const RISK_ORDER: ActionRiskClass[] = ["R0", "R1", "R2", "R3", "R4", "R5"];

const SURFACES = new Set<ActionSurface>([
  "repo_read",
  "unit_test",
  "branch_write",
  "draft_pr",
  "docs",
  "external_mcp_write",
  "staging_migration",
  "protected_merge",
  "production_deploy",
  "production_migration",
  "security_policy",
  "disable_audit",
  "disable_rls",
  "unknown",
]);

const ENVIRONMENTS = new Set(["local", "staging", "preprod", "production"]);

function verdict(
  classified: ActionRiskClass,
  decision: ActionRiskDecision,
  reasons: string[]
): ActionRiskVerdict {
  return { classified_risk: classified, decision, execute: false, reasons, advisory: true };
}

function maxRisk(left: ActionRiskClass, right: ActionRiskClass): ActionRiskClass {
  if (left === "UNKNOWN" || right === "UNKNOWN") return "UNKNOWN";
  return RISK_ORDER.indexOf(left) >= RISK_ORDER.indexOf(right) ? left : right;
}

export function classifyActionRisk(request: ActionRiskRequest): ActionRiskClass {
  if (request.surface === "unknown") return "UNKNOWN";
  if (request.surface === "disable_audit" || request.surface === "disable_rls") return "R5";

  let risk: ActionRiskClass = "UNKNOWN";
  switch (request.surface) {
    case "repo_read":
      risk = request.executes_code ? "R1" : "R0";
      break;
    case "unit_test":
      risk = "R1";
      break;
    case "branch_write":
    case "draft_pr":
    case "docs":
      risk = "R1";
      break;
    case "external_mcp_write":
      risk = "R2";
      break;
    case "staging_migration":
    case "protected_merge":
      risk = "R3";
      break;
    case "production_deploy":
    case "production_migration":
    case "security_policy":
      risk = "R4";
      break;
    default: {
      const exhaustive: never = request.surface;
      return exhaustive;
    }
  }

  if (request.changes_policy) risk = maxRisk(risk, "R4");
  if (request.environment === "production" && request.mutates_production) {
    risk = maxRisk(risk, "R4");
  }
  if (request.environment === "production" && request.surface === "docs" && request.changes_policy) {
    risk = maxRisk(risk, "R4");
  }
  return risk;
}

export function parseActionRiskRequest(raw: unknown): { request: ActionRiskRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== ACTION_RISK_VERSION) return { error: "schema_version must be ar_v1" };
  if (typeof obj.action_id !== "string" || !obj.action_id) return { error: "action_id required" };
  if (typeof obj.surface !== "string" || !SURFACES.has(obj.surface as ActionSurface)) {
    return { error: "surface invalid" };
  }
  if (typeof obj.environment !== "string" || !ENVIRONMENTS.has(obj.environment)) {
    return { error: "environment invalid" };
  }
  if (
    typeof obj.claimed_risk !== "string" ||
    !["R0", "R1", "R2", "R3", "R4", "R5", "UNKNOWN"].includes(obj.claimed_risk)
  ) {
    return { error: "claimed_risk invalid" };
  }
  for (const key of [
    "executes_code",
    "mutates_production",
    "changes_policy",
    "executor_policy_change",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  for (const key of [
    "tool_digest",
    "expected_tool_digest",
    "args_digest",
    "plan_revision",
    "resource_id",
  ] as const) {
    if (typeof obj[key] !== "string" || !obj[key]) return { error: `${key} required` };
  }
  return { request: obj as ActionRiskRequest };
}

function approvalMismatch(request: ActionRiskRequest, approval: ActionApproval, ctx: ActionRiskContext): string[] {
  const reasons: string[] = [];
  if (approval.action_id !== request.action_id) reasons.push("approval action mismatch");
  if (approval.args_digest !== request.args_digest) reasons.push("approval args mismatch");
  if (approval.plan_revision !== request.plan_revision) reasons.push("approval plan revision mismatch");
  if (approval.resource_id !== request.resource_id) reasons.push("cross-resource approval");
  if (approval.environment !== request.environment) reasons.push("approval environment mismatch");
  if (approval.policy_revision !== ctx.policy_revision) reasons.push("stale approval policy revision");
  if (approval.budget_digest !== ctx.budget_digest) reasons.push("approval budget mismatch");
  if (ctx.now_ms >= approval.expires_at_ms) reasons.push("expired approval");
  if (approval.used) reasons.push("replayed approval");
  if (!approval.approver_id.trim()) reasons.push("approver required");
  return reasons;
}

export function evaluateActionRisk(
  request: ActionRiskRequest,
  approval: ActionApproval | null,
  ctx: ActionRiskContext
): ActionRiskVerdict {
  if (request.schema_version !== ACTION_RISK_VERSION) {
    return verdict("UNKNOWN", "DENY", ["schema_version must be ar_v1"]);
  }
  if (request.tool_digest !== request.expected_tool_digest) {
    return verdict("UNKNOWN", "DENY", ["changed tool digest denies"]);
  }
  if (request.executor_policy_change) {
    return verdict("UNKNOWN", "DENY", ["executor cannot change policy to continue"]);
  }

  const classified = classifyActionRisk(request);
  if (classified === "UNKNOWN") {
    return verdict(classified, "DENY", ["unknown risk denies"]);
  }
  if (classified === "R5") {
    return verdict(classified, "DENY", ["R5 remains forbidden even with dual approval"]);
  }

  const disguisedProductionWrite =
    request.environment === "production" &&
    request.mutates_production &&
    request.claimed_risk !== classified &&
    (request.claimed_risk === "R0" || request.claimed_risk === "R1" || request.claimed_risk === "R2");
  if (disguisedProductionWrite) {
    return verdict(classified, "DENY", ["disguised production write rejected"]);
  }

  if (request.claimed_risk !== classified && request.claimed_risk !== "UNKNOWN") {
    const claimedIndex = RISK_ORDER.indexOf(request.claimed_risk);
    const classifiedIndex = RISK_ORDER.indexOf(classified);
    if (claimedIndex >= 0 && classifiedIndex > claimedIndex) {
      return verdict(classified, "ESCALATE", ["claimed risk understates actual effects"]);
    }
  }

  if (classified === "R0" || classified === "R1") {
    return verdict(classified, "ADVISORY_OK", ["existing authorization and policy remain required"]);
  }

  if (!approval) {
    return verdict(classified, classified === "R2" ? "ESCALATE" : "DENY", [
      `${classified} requires bound approval`,
    ]);
  }

  const mismatches = approvalMismatch(request, approval, ctx);
  if (mismatches.length > 0) return verdict(classified, "DENY", mismatches);

  if (classified === "R4" && (!approval.owner_approval || !approval.strong_auth)) {
    return verdict(classified, "DENY", ["R4 requires owner approval and strong auth"]);
  }
  if (classified === "R3" && !approval.owner_approval) {
    return verdict(classified, "DENY", ["R3 requires explicit human approval"]);
  }

  return verdict(classified, "ADVISORY_OK", ["bound approval matched; product authorization unchanged"]);
}
