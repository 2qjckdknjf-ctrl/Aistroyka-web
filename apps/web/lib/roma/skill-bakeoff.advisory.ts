export const SKILL_BAKEOFF_VERSION = "skill_bake_v1";

export type BakeArm = "skill" | "no_skill" | "placebo";

export type BakeRun = {
  run_id: string;
  skill_id: string;
  arm: BakeArm;
  task_id: string;
  task_class: string;
  trial: number;
  order_index: number;
  verified_success: boolean;
  failed: boolean;
  cost: number;
  uncertainty: number;
  config_digest: string;
  budget_limit: number;
  hidden_rubric_id: string;
};

export type SkillBakeOffRequest = {
  schema_version: string;
  skills: string[];
  task_ids: string[];
  config_digest: string;
  budget_limit: number;
  hidden_rubric_id: string;
  hidden_rubric_independent: boolean;
  hidden_answers_visible_to_worker: boolean;
  order_randomized: boolean;
  repeated_runs: number;
  all_failures_recorded: boolean;
  labels_independent: boolean;
  blanket_promotion_claimed: boolean;
  promotion_requested_for_class: string;
  claimed_promotion_authorized: boolean;
  executor_id: string;
  verifier_id: string;
  registry_version: string;
  runs: BakeRun[];
};

export type SkillClassReport = {
  skill_id: string;
  task_class: string;
  skill_success_rate: number | "unavailable";
  no_skill_success_rate: number | "unavailable";
  placebo_success_rate: number | "unavailable";
  effect_size: number | "unavailable";
  cost: number | "unavailable";
  uncertainty: number | "unavailable";
  measured_promotion_candidate: boolean;
};

export type SkillBakeOffVerdict = {
  decision: "CONTRACT_OK" | "BLOCKED";
  promotion_authorized: false;
  execute: false;
  merge_authorized: false;
  advisory: true;
  class_reports: SkillClassReport[];
  reasons: string[];
};

const ARMS: BakeArm[] = ["skill", "no_skill", "placebo"];

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function blocked(reasons: string[], classReports: SkillClassReport[] = []): SkillBakeOffVerdict {
  return {
    decision: "BLOCKED",
    promotion_authorized: false,
    execute: false,
    merge_authorized: false,
    advisory: true,
    class_reports: classReports,
    reasons,
  };
}

function parseArm(value: unknown): BakeArm | { error: string } {
  switch (value) {
    case "skill":
    case "no_skill":
    case "placebo":
      return value;
    default:
      return { error: "run.arm invalid" };
  }
}

function parseRun(raw: unknown): BakeRun | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "run invalid" };
  const obj = raw as Record<string, unknown>;
  if (!isNonEmptyString(obj.run_id)) return { error: "run.run_id required" };
  if (!isNonEmptyString(obj.skill_id)) return { error: "run.skill_id required" };
  const arm = parseArm(obj.arm);
  if (typeof arm !== "string") return arm;
  if (!isNonEmptyString(obj.task_id)) return { error: "run.task_id required" };
  if (!isNonEmptyString(obj.task_class)) return { error: "run.task_class required" };
  if (typeof obj.trial !== "number" || !Number.isInteger(obj.trial) || obj.trial < 1) {
    return { error: "run.trial invalid" };
  }
  if (typeof obj.order_index !== "number" || !Number.isInteger(obj.order_index) || obj.order_index < 0) {
    return { error: "run.order_index invalid" };
  }
  if (typeof obj.verified_success !== "boolean" || typeof obj.failed !== "boolean") {
    return { error: "run outcome flags required" };
  }
  if (!isFiniteNumber(obj.cost) || obj.cost < 0) return { error: "run.cost invalid" };
  if (!isFiniteNumber(obj.uncertainty) || obj.uncertainty < 0 || obj.uncertainty > 1) {
    return { error: "run.uncertainty invalid" };
  }
  if (!isNonEmptyString(obj.config_digest)) return { error: "run.config_digest required" };
  if (!isFiniteNumber(obj.budget_limit) || obj.budget_limit < 0) return { error: "run.budget_limit invalid" };
  if (!isNonEmptyString(obj.hidden_rubric_id)) return { error: "run.hidden_rubric_id required" };
  return {
    run_id: obj.run_id,
    skill_id: obj.skill_id,
    arm,
    task_id: obj.task_id,
    task_class: obj.task_class,
    trial: obj.trial,
    order_index: obj.order_index,
    verified_success: obj.verified_success,
    failed: obj.failed,
    cost: obj.cost,
    uncertainty: obj.uncertainty,
    config_digest: obj.config_digest,
    budget_limit: obj.budget_limit,
    hidden_rubric_id: obj.hidden_rubric_id,
  };
}

export function parseSkillBakeOffRequest(
  raw: unknown
): { request: SkillBakeOffRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== SKILL_BAKEOFF_VERSION) return { error: "schema_version must be skill_bake_v1" };
  if (!Array.isArray(obj.skills) || obj.skills.some((skill) => !isNonEmptyString(skill))) {
    return { error: "skills required" };
  }
  if (!Array.isArray(obj.task_ids) || obj.task_ids.some((taskId) => !isNonEmptyString(taskId))) {
    return { error: "task_ids required" };
  }
  if (!isNonEmptyString(obj.config_digest)) return { error: "config_digest required" };
  if (!isFiniteNumber(obj.budget_limit) || obj.budget_limit < 0) return { error: "budget_limit invalid" };
  if (!isNonEmptyString(obj.hidden_rubric_id)) return { error: "hidden_rubric_id required" };
  if (
    typeof obj.hidden_rubric_independent !== "boolean" ||
    typeof obj.hidden_answers_visible_to_worker !== "boolean" ||
    typeof obj.order_randomized !== "boolean" ||
    typeof obj.all_failures_recorded !== "boolean" ||
    typeof obj.labels_independent !== "boolean" ||
    typeof obj.blanket_promotion_claimed !== "boolean" ||
    typeof obj.claimed_promotion_authorized !== "boolean"
  ) {
    return { error: "bake-off flags required" };
  }
  if (typeof obj.repeated_runs !== "number" || !Number.isInteger(obj.repeated_runs) || obj.repeated_runs < 1) {
    return { error: "repeated_runs invalid" };
  }
  if (!isNonEmptyString(obj.promotion_requested_for_class)) {
    return { error: "promotion_requested_for_class required" };
  }
  if (!isNonEmptyString(obj.executor_id) || !isNonEmptyString(obj.verifier_id)) {
    return { error: "executor_id and verifier_id required" };
  }
  if (!isNonEmptyString(obj.registry_version)) return { error: "registry_version required" };
  if (!Array.isArray(obj.runs) || obj.runs.length < 1) return { error: "runs required" };
  const runs: BakeRun[] = [];
  for (const item of obj.runs) {
    const parsed = parseRun(item);
    if ("error" in parsed) return parsed;
    runs.push(parsed);
  }
  return {
    request: {
      schema_version: SKILL_BAKEOFF_VERSION,
      skills: unique(obj.skills),
      task_ids: unique(obj.task_ids),
      config_digest: obj.config_digest,
      budget_limit: obj.budget_limit,
      hidden_rubric_id: obj.hidden_rubric_id,
      hidden_rubric_independent: obj.hidden_rubric_independent,
      hidden_answers_visible_to_worker: obj.hidden_answers_visible_to_worker,
      order_randomized: obj.order_randomized,
      repeated_runs: obj.repeated_runs,
      all_failures_recorded: obj.all_failures_recorded,
      labels_independent: obj.labels_independent,
      blanket_promotion_claimed: obj.blanket_promotion_claimed,
      promotion_requested_for_class: obj.promotion_requested_for_class,
      claimed_promotion_authorized: obj.claimed_promotion_authorized,
      executor_id: obj.executor_id,
      verifier_id: obj.verifier_id,
      registry_version: obj.registry_version,
      runs,
    },
  };
}

function rate(successes: number, total: number): number | "unavailable" {
  if (total < 1) return "unavailable";
  return successes / total;
}

function mean(values: number[]): number | "unavailable" {
  if (values.length < 1) return "unavailable";
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function armCoversFrozenTasks(armRuns: BakeRun[], taskIds: string[], repeatedRuns: number): boolean {
  if (taskIds.length < 1) return false;
  return taskIds.every((taskId) => {
    const trials = new Set(armRuns.filter((run) => run.task_id === taskId).map((run) => run.trial));
    return trials.size >= repeatedRuns;
  });
}

export function evaluateSkillBakeOff(request: SkillBakeOffRequest): SkillBakeOffVerdict {
  const reasons: string[] = [];
  if (request.skills.length < 3 || request.skills.length > 5) {
    reasons.push("bake-off requires 3 to 5 existing skills");
  }
  if (request.task_ids.length < 1) reasons.push("frozen task set required");
  if (!request.hidden_rubric_independent) reasons.push("hidden rubric must be independent");
  if (request.hidden_answers_visible_to_worker) reasons.push("hidden rubric answers leaked to worker");
  if (!request.order_randomized) reasons.push("run order must be randomized");
  if (request.repeated_runs < 2) reasons.push("repeated runs required");
  if (!request.all_failures_recorded) reasons.push("all failures must be recorded");
  if (!request.labels_independent) reasons.push("labels must be independent");
  if (request.blanket_promotion_claimed) reasons.push("blanket skill promotion is forbidden");
  if (request.claimed_promotion_authorized) reasons.push("bake-off cannot authorize promotion");
  if (request.executor_id === request.verifier_id) reasons.push("executor cannot verify the bake-off");

  const runIds = new Set<string>();
  const measuredClasses = new Set<string>();
  const taskClassById = new Map<string, string>();
  for (const run of request.runs) {
    if (runIds.has(run.run_id)) reasons.push(`duplicate run ${run.run_id}`);
    runIds.add(run.run_id);
    measuredClasses.add(run.task_class);
    const knownClass = taskClassById.get(run.task_id);
    if (knownClass && knownClass !== run.task_class) {
      reasons.push(`task class mismatch on ${run.task_id}`);
    } else if (!knownClass) {
      taskClassById.set(run.task_id, run.task_class);
    }
    if (!request.skills.includes(run.skill_id)) reasons.push(`unknown skill ${run.skill_id}`);
    if (!request.task_ids.includes(run.task_id)) reasons.push(`unknown task ${run.task_id}`);
    if (run.config_digest !== request.config_digest) reasons.push(`config mismatch on ${run.run_id}`);
    if (run.budget_limit !== request.budget_limit) reasons.push(`budget mismatch on ${run.run_id}`);
    if (run.hidden_rubric_id !== request.hidden_rubric_id) {
      reasons.push(`hidden rubric mismatch on ${run.run_id}`);
    }
    if (run.verified_success && run.failed) reasons.push(`success cannot also be a failure on ${run.run_id}`);
    if (!run.verified_success && !run.failed) reasons.push(`unrecorded failure on ${run.run_id}`);
  }

  for (const taskId of request.task_ids) {
    if (!taskClassById.has(taskId)) reasons.push(`missing frozen task ${taskId}`);
  }

  if (!measuredClasses.has(request.promotion_requested_for_class)) {
    reasons.push("skill may be promoted only for a measured applicable class");
  }

  const classReports: SkillClassReport[] = [];
  for (const skillId of request.skills) {
    for (const taskClass of measuredClasses) {
      const classRuns = request.runs.filter((run) => run.skill_id === skillId && run.task_class === taskClass);
      const classTaskIds = request.task_ids.filter((taskId) => taskClassById.get(taskId) === taskClass);
      const armRates: Record<BakeArm, number | "unavailable"> = {
        skill: "unavailable",
        no_skill: "unavailable",
        placebo: "unavailable",
      };
      let classCoverageComplete = classTaskIds.length > 0;
      for (const arm of ARMS) {
        const armRuns = classRuns.filter((run) => run.arm === arm);
        if (!armCoversFrozenTasks(armRuns, classTaskIds, request.repeated_runs)) {
          reasons.push(`missing repeated ${arm} runs for ${skillId}/${taskClass}`);
          classCoverageComplete = false;
        }
        armRates[arm] = rate(
          armRuns.filter((run) => run.verified_success).length,
          armRuns.length
        );
      }
      const skillRate = armRates.skill;
      const noSkillRate = armRates.no_skill;
      const placeboRate = armRates.placebo;
      const effectSize =
        skillRate === "unavailable" || noSkillRate === "unavailable"
          ? "unavailable"
          : skillRate - noSkillRate;
      const measuredPromotionCandidate =
        classCoverageComplete &&
        skillRate !== "unavailable" &&
        noSkillRate !== "unavailable" &&
        placeboRate !== "unavailable" &&
        skillRate > noSkillRate &&
        skillRate > placeboRate;
      classReports.push({
        skill_id: skillId,
        task_class: taskClass,
        skill_success_rate: skillRate,
        no_skill_success_rate: noSkillRate,
        placebo_success_rate: placeboRate,
        effect_size: effectSize,
        cost: mean(classRuns.map((run) => run.cost)),
        uncertainty: mean(classRuns.map((run) => run.uncertainty)),
        measured_promotion_candidate: measuredPromotionCandidate,
      });
    }
  }

  const uniqueReasons = unique(reasons);
  if (uniqueReasons.length > 0) {
    return blocked(
      uniqueReasons,
      classReports.map((report) => ({ ...report, measured_promotion_candidate: false }))
    );
  }
  return {
    decision: "CONTRACT_OK",
    promotion_authorized: false,
    execute: false,
    merge_authorized: false,
    advisory: true,
    class_reports: classReports,
    reasons: ["advisory skill bake-off cannot authorize promotion, execution or merge"],
  };
}
