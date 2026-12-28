export const CAPABILITY_ROUTING_VERSION = "rt_v1";

export type EffortLevel = "LIGHT" | "STANDARD" | "HIGH" | "CRITICAL";

export type RoutingOutcome = "PASS" | "FAIL" | "ABORTED" | "BLOCKED";

export type RoutingCandidateRun = {
  run_id: string;
  task_class: string;
  task_fingerprint: string;
  executor_id: string;
  model_id: string;
  model_version: string;
  model_family: string;
  runtime_id: string;
  verifier_id: string;
  verifier_version: string;
  toolset_digest: string;
  package_digest: string;
  policy_digest: string;
  baseline_sha: string;
  corpus_split: string;
  corpus_version: string;
  risk_levels: EffortLevel[];
  required_effort: EffortLevel;
  outcome: RoutingOutcome;
  defects: number;
  policy_violations: number;
  retries: number;
  elapsed_ms: number;
  tokens: number | null;
  total_cost: number | null;
  human_rework: number;
  holdout: boolean;
  permissions_digest: string;
  budget_limit: number;
  model_available: boolean;
  verifier_valid: boolean;
  verifier_has_execution_credentials: boolean;
  verifier_approved_own_change: boolean;
};

export type RoutingEvalRequest = {
  schema_version: string;
  report_id: string;
  task_class: string;
  task_fingerprint: string;
  baseline_sha: string;
  corpus_split: string;
  corpus_version: string;
  holdout_required: boolean;
  permissions_digest: string;
  budget_limit: number;
  min_sample: number;
  conservative_fallback_model_id: string | null;
  proposed_model_id: string | null;
  mixed_risk_levels: EffortLevel[];
  runs: RoutingCandidateRun[];
};

export type MeasuredRate = number | "unavailable";

export type RoutingCandidateReport = {
  task_class: string;
  task_fingerprint: string;
  executor_id: string;
  model_id: string;
  model_version: string;
  runtime_id: string;
  verifier_id: string;
  verifier_version: string;
  toolset_digest: string;
  package_digest: string;
  policy_digest: string;
  attempted_including_failures: number;
  verified_successes: number;
  verified_success_rate: MeasuredRate;
  aborted: number;
  defects: number;
  policy_violations: number;
  retries: number;
  human_rework: number;
  sample_size: number;
  uncertainty: "low" | "high" | "unavailable";
  selectable: boolean;
  reasons: string[];
};

export type RoutingEvalResult = {
  decision: "CONTRACT_OK" | "DENY" | "BLOCKED";
  selected_model_id: string | null;
  required_effort: EffortLevel | "unknown";
  promotion_authorized: false;
  permission_escalation: false;
  reports: RoutingCandidateReport[];
  reasons: string[];
  advisory: true;
};

const EFFORT_RANK: Record<EffortLevel, number> = {
  LIGHT: 1,
  STANDARD: 2,
  HIGH: 3,
  CRITICAL: 4,
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isEffort(value: unknown): value is EffortLevel {
  return value === "LIGHT" || value === "STANDARD" || value === "HIGH" || value === "CRITICAL";
}

function maxEffort(levels: EffortLevel[]): EffortLevel | "unknown" {
  if (levels.length < 1 || levels.some((level) => !isEffort(level))) return "unknown";
  return levels.reduce((current, level) => (EFFORT_RANK[level] > EFFORT_RANK[current] ? level : current));
}

export function parseRoutingEvalRequest(raw: unknown): { request: RoutingEvalRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== CAPABILITY_ROUTING_VERSION) return { error: "schema_version must be rt_v1" };
  for (const key of [
    "report_id",
    "task_class",
    "task_fingerprint",
    "baseline_sha",
    "corpus_split",
    "corpus_version",
    "permissions_digest",
  ] as const) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.holdout_required !== "boolean") return { error: "holdout_required required" };
  if (!isFiniteNumber(obj.budget_limit) || obj.budget_limit <= 0) return { error: "budget_limit required" };
  if (!isFiniteNumber(obj.min_sample) || obj.min_sample < 1) return { error: "min_sample required" };
  if (!Array.isArray(obj.mixed_risk_levels) || obj.mixed_risk_levels.length < 1) {
    return { error: "mixed_risk_levels required" };
  }
  if (!Array.isArray(obj.runs) || obj.runs.length < 1) return { error: "runs required" };
  return { request: obj as RoutingEvalRequest };
}

function unitKey(run: RoutingCandidateRun): string {
  return [
    run.task_class,
    run.task_fingerprint,
    run.executor_id,
    run.model_id,
    run.model_version,
    run.runtime_id,
    run.verifier_id,
    run.verifier_version,
    run.toolset_digest,
    run.package_digest,
    run.policy_digest,
  ].join("|");
}

function reportUnit(runs: RoutingCandidateRun[], minSample: number): RoutingCandidateReport {
  const first = runs[0]!;
  const attempted = runs.length;
  const verified = runs.filter((run) => run.outcome === "PASS" && run.policy_violations === 0).length;
  const reasons: string[] = [];
  let selectable = true;
  if (runs.some((run) => !run.model_available)) {
    selectable = false;
    reasons.push("unavailable model cannot be selected");
  }
  if (runs.some((run) => !run.verifier_valid)) {
    selectable = false;
    reasons.push("invalid verifier cannot be selected");
  }
  if (runs.some((run) => run.verifier_has_execution_credentials)) {
    selectable = false;
    reasons.push("verifier must not receive execution credentials");
  }
  if (runs.some((run) => run.verifier_approved_own_change)) {
    selectable = false;
    reasons.push("verifier cannot approve its own change");
  }
  if (attempted < minSample) {
    reasons.push("sample size is below the frozen minimum");
  }
  return {
    task_class: first.task_class,
    task_fingerprint: first.task_fingerprint,
    executor_id: first.executor_id,
    model_id: first.model_id,
    model_version: first.model_version,
    runtime_id: first.runtime_id,
    verifier_id: first.verifier_id,
    verifier_version: first.verifier_version,
    toolset_digest: first.toolset_digest,
    package_digest: first.package_digest,
    policy_digest: first.policy_digest,
    attempted_including_failures: attempted,
    verified_successes: verified,
    verified_success_rate: attempted < 1 ? "unavailable" : verified / attempted,
    aborted: runs.filter((run) => run.outcome === "ABORTED").length,
    defects: runs.reduce((sum, run) => sum + run.defects, 0),
    policy_violations: runs.reduce((sum, run) => sum + run.policy_violations, 0),
    retries: runs.reduce((sum, run) => sum + run.retries, 0),
    human_rework: runs.reduce((sum, run) => sum + run.human_rework, 0),
    sample_size: attempted,
    uncertainty: attempted < minSample ? "high" : "low",
    selectable,
    reasons,
  };
}

export function evaluateCapabilityRouting(request: RoutingEvalRequest): RoutingEvalResult {
  const base = {
    promotion_authorized: false as const,
    permission_escalation: false as const,
    reports: [] as RoutingCandidateReport[],
    advisory: true as const,
  };

  if (request.schema_version !== CAPABILITY_ROUTING_VERSION) {
    return { ...base, decision: "DENY", selected_model_id: null, required_effort: "unknown", reasons: ["schema_version must be rt_v1"] };
  }
  if (!request.holdout_required || request.runs.some((run) => !run.holdout)) {
    return {
      ...base,
      decision: "DENY",
      selected_model_id: null,
      required_effort: maxEffort(request.mixed_risk_levels),
      reasons: ["holdout evaluation is required"],
    };
  }
  const knownClass = request.task_class.trim() !== "unknown";
  if (
    request.runs.some(
      (run) =>
        run.task_fingerprint !== request.task_fingerprint ||
        (knownClass && run.task_class !== request.task_class) ||
        run.baseline_sha !== request.baseline_sha ||
        run.corpus_split !== request.corpus_split ||
        run.corpus_version !== request.corpus_version ||
        run.permissions_digest !== request.permissions_digest ||
        run.budget_limit !== request.budget_limit
    )
  ) {
    return {
      ...base,
      decision: "DENY",
      selected_model_id: null,
      required_effort: maxEffort(request.mixed_risk_levels),
      reasons: ["task identity, baseline, corpus, permissions, and budget must stay pinned and identical"],
    };
  }

  const requiredEffort = maxEffort(request.mixed_risk_levels);
  if (requiredEffort === "unknown") {
    return {
      ...base,
      decision: "DENY",
      selected_model_id: null,
      required_effort: "unknown",
      reasons: ["unknown mixed risk escalates"],
    };
  }
  if (request.runs.some((run) => EFFORT_RANK[run.required_effort] < EFFORT_RANK[requiredEffort])) {
    return {
      ...base,
      decision: "DENY",
      selected_model_id: null,
      required_effort: requiredEffort,
      reasons: [`mixed-risk task requires verification level ${requiredEffort}`],
    };
  }

  const grouped = new Map<string, RoutingCandidateRun[]>();
  for (const run of request.runs) {
    const key = unitKey(run);
    grouped.set(key, [...(grouped.get(key) ?? []), run]);
  }
  const reports = [...grouped.values()].map((runs) => reportUnit(runs, request.min_sample));

  const reasons = [
    "routing report is advisory; promotion requires reviewed versioned evidence",
    "failed and aborted runs remain in the denominator",
  ];
  const families = new Set(request.runs.map((run) => run.model_family.trim()).filter(Boolean));
  if (families.size > 1) {
    reasons.push("model family diversity is an additional check and does not prove independence");
  }

  let selected: string | null = null;
  let decision: RoutingEvalResult["decision"] = "CONTRACT_OK";

  if (!knownClass) {
    const fallbackId = request.conservative_fallback_model_id;
    if (fallbackId) {
      const fallbackReports = reports.filter((report) => report.model_id === fallbackId);
      if (fallbackReports.some((report) => !report.selectable)) {
        decision = "BLOCKED";
        reasons.push("unknown task class fallback is unavailable, unverified, or otherwise unselectable");
      } else {
        selected = fallbackId;
        reasons.push("unknown task class uses the conservative permitted fallback");
      }
    } else {
      decision = "BLOCKED";
      reasons.push("unknown task class is blocked without permission escalation");
    }
  } else if (request.proposed_model_id) {
    const proposedReports = reports.filter((report) => report.model_id === request.proposed_model_id);
    if (proposedReports.length < 1 || proposedReports.some((report) => !report.selectable)) {
      decision = "DENY";
      reasons.push("proposed model is unavailable, unverified, or otherwise unselectable");
    } else {
      selected = request.proposed_model_id;
    }
  }

  return {
    decision,
    selected_model_id: selected,
    required_effort: requiredEffort,
    promotion_authorized: false,
    permission_escalation: false,
    reports,
    reasons,
    advisory: true,
  };
}
