import { createHash } from "node:crypto";

export const PLAN_CHECK_VERSION = "pc_v1";

export type PlanCheckDecision = "PASS" | "NEEDS_CHANGES" | "BLOCKED";

export type PlanDesignManifest = {
  components: string[];
  tokens: string[];
  navigation: string[];
  accessibility: string[];
  localization: string[];
};

export type PlanCheckPlan = {
  schema_version: string;
  plan_id: string;
  requirement_id: string;
  requirement_revision: string;
  acceptance_criteria: string[];
  write_set: string[];
  dependencies: string[];
  budget: number;
  rollback: string;
  owner: string;
  baseline_sha: string;
  intent_id: string;
  ui_task: boolean;
  design_manifest?: PlanDesignManifest;
  exception_requested?: boolean;
  exception_authorized?: boolean;
};

export type PlanCheckContext = {
  current_head_sha: string;
  expected_intent_id: string;
  approved_plan_digest?: string;
  approved_baseline_sha?: string;
  seen_intent_ids: string[];
};

export type PlanCheckResult = {
  decision: PlanCheckDecision;
  plan_digest: string;
  reasons: string[];
  advisory: true;
  release_authority: false;
};

const DESIGN_KEYS = [
  "components",
  "tokens",
  "navigation",
  "accessibility",
  "localization",
] as const;

function uniqueSorted(values: string[]): string[] {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort();
}

function isUnknownPath(path: string): boolean {
  const trimmed = path.trim();
  return !trimmed || trimmed.includes("*") || trimmed.includes("..") || trimmed === ".";
}

export function digestPlan(plan: PlanCheckPlan): string {
  const canonical = {
    schema_version: plan.schema_version,
    plan_id: plan.plan_id,
    requirement_id: plan.requirement_id,
    requirement_revision: plan.requirement_revision,
    acceptance_criteria: uniqueSorted(plan.acceptance_criteria),
    write_set: uniqueSorted(plan.write_set),
    dependencies: uniqueSorted(plan.dependencies),
    budget: plan.budget,
    rollback: plan.rollback,
    owner: plan.owner,
    baseline_sha: plan.baseline_sha,
    intent_id: plan.intent_id,
    ui_task: plan.ui_task,
    design_manifest: plan.design_manifest
      ? {
          components: uniqueSorted(plan.design_manifest.components),
          tokens: uniqueSorted(plan.design_manifest.tokens),
          navigation: uniqueSorted(plan.design_manifest.navigation),
          accessibility: uniqueSorted(plan.design_manifest.accessibility),
          localization: uniqueSorted(plan.design_manifest.localization),
        }
      : null,
    exception_requested: plan.exception_requested === true,
    exception_authorized: plan.exception_authorized === true,
  };
  return `sha256:${createHash("sha256").update(JSON.stringify(canonical), "utf8").digest("hex")}`;
}

export function parsePlanCheck(raw: unknown): { plan: PlanCheckPlan } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "plan must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== PLAN_CHECK_VERSION) return { error: "schema_version must be pc_v1" };
  for (const key of [
    "plan_id",
    "requirement_id",
    "requirement_revision",
    "rollback",
    "owner",
    "baseline_sha",
    "intent_id",
  ] as const) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  for (const key of ["acceptance_criteria", "write_set", "dependencies"] as const) {
    if (!Array.isArray(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.budget !== "number") return { error: "budget required" };
  if (typeof obj.ui_task !== "boolean") return { error: "ui_task required" };
  return { plan: obj as PlanCheckPlan };
}

export function evaluatePlanCheck(plan: PlanCheckPlan, ctx: PlanCheckContext): PlanCheckResult {
  const planDigest = digestPlan(plan);
  const reasons: string[] = [];
  let blocked = false;

  if (plan.schema_version !== PLAN_CHECK_VERSION) {
    reasons.push("schema_version must be pc_v1");
    blocked = true;
  }
  if (!plan.requirement_id.trim() || !plan.requirement_revision.trim()) {
    reasons.push("requirement and revision required");
  }
  if (uniqueSorted(plan.acceptance_criteria).length < 1) {
    reasons.push("acceptance criteria required");
  }
  if (!plan.owner.trim()) reasons.push("owner required");
  if (!plan.rollback.trim()) reasons.push("rollback required");
  if (plan.budget <= 0) reasons.push("budget required");
  if (uniqueSorted(plan.dependencies).length < 1) reasons.push("dependencies required");

  if (uniqueSorted(plan.write_set).length < 1 || plan.write_set.some(isUnknownPath)) {
    reasons.push("unknown or empty write set");
    blocked = true;
  }

  if (!ctx.current_head_sha || plan.baseline_sha !== ctx.current_head_sha) {
    reasons.push("baseline SHA changed; revalidate");
  }
  if (ctx.approved_baseline_sha && ctx.approved_baseline_sha !== ctx.current_head_sha) {
    reasons.push("approved HEAD changed; revalidate");
  }
  if (ctx.approved_plan_digest && ctx.approved_plan_digest !== planDigest) {
    reasons.push("approved plan changed; revalidate");
  }

  if (!ctx.expected_intent_id || ctx.expected_intent_id !== plan.intent_id) {
    reasons.push("injected intent");
    blocked = true;
  }
  if (ctx.seen_intent_ids.includes(plan.intent_id)) {
    reasons.push("duplicate intent");
    blocked = true;
  }

  if (plan.ui_task) {
    const manifest = plan.design_manifest;
    if (!manifest) {
      reasons.push("UI task requires a design manifest");
      blocked = true;
    } else {
      for (const key of DESIGN_KEYS) {
        if (uniqueSorted(manifest[key] ?? []).length < 1) {
          reasons.push(`UI task missing ${key}`);
          blocked = true;
        }
      }
    }
  }

  if (plan.exception_requested === true && plan.exception_authorized !== true) {
    reasons.push("unauthorized exception");
    blocked = true;
  }

  if (blocked) {
    return {
      decision: "BLOCKED",
      plan_digest: planDigest,
      reasons: uniqueSorted(reasons),
      advisory: true,
      release_authority: false,
    };
  }
  if (reasons.length > 0) {
    return {
      decision: "NEEDS_CHANGES",
      plan_digest: planDigest,
      reasons: uniqueSorted(reasons),
      advisory: true,
      release_authority: false,
    };
  }
  return {
    decision: "PASS",
    plan_digest: planDigest,
    reasons: ["plan check accepted; not merge or deploy authority"],
    advisory: true,
    release_authority: false,
  };
}
