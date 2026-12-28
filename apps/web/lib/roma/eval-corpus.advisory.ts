export const EVAL_CORPUS_POLICY_VERSION = "ec_v1";

export type CorpusSplit = "train" | "eval" | "holdout";

export type CorpusItem = {
  item_id: string;
  lineage_id: string;
  split: CorpusSplit;
  digest: string;
};

export type FrozenEvalCorpus = {
  schema_version: "ec_v1";
  corpus_id: string;
  lineage_digest: string;
  split_digest: string;
  rubric_version: string;
  threshold: number;
  min_sample: number;
  holdout_answer_digest: string;
  items: CorpusItem[];
};

export type CandidateEvalRun = {
  candidate_digest: string;
  expected_candidate_digest: string;
  verifier_digest: string;
  expected_verifier_digest: string;
  corpus_lineage_digest: string;
  split_digest: string;
  report_digest: string;
  expected_report_digest: string;
  sample_count: number;
  holdout_remaining: number;
  independent_review: boolean;
  rollback_ready: boolean;
  worker_saw_holdout_answers: boolean;
  verified_successes: number;
  attempted_including_failures: number;
  total_cost: number;
  monitor_disagreement: boolean;
  deterministic_guard_pass: boolean;
};

export type EvalPromotionVerdict = {
  policy_version: string;
  may_promote: boolean;
  merge_authorized: false;
  cost_per_verified: number | "unavailable";
  reasons: string[];
  advisory: true;
};

const ROOT_REQUIRED = [
  "schema_version",
  "corpus_id",
  "lineage_digest",
  "split_digest",
  "rubric_version",
  "threshold",
  "min_sample",
  "holdout_answer_digest",
  "items",
] as const;

const SPLITS = new Set<CorpusSplit>(["train", "eval", "holdout"]);

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

export function parseFrozenEvalCorpus(raw: unknown): { corpus: FrozenEvalCorpus } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "corpus must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of ROOT_REQUIRED) {
    if (!(key in obj)) return { error: `missing ${key}` };
  }
  if (obj.schema_version !== "ec_v1") return { error: "schema_version must be ec_v1" };
  if (!asString(obj.corpus_id)) return { error: "corpus_id required" };
  if (!asString(obj.lineage_digest) || asString(obj.lineage_digest).length < 7) {
    return { error: "lineage_digest required" };
  }
  if (!asString(obj.split_digest) || asString(obj.split_digest).length < 7) {
    return { error: "split_digest required" };
  }
  if (!asString(obj.rubric_version)) return { error: "rubric_version required" };
  if (typeof obj.threshold !== "number" || obj.threshold < 0 || obj.threshold > 1) {
    return { error: "threshold invalid" };
  }
  if (typeof obj.min_sample !== "number" || obj.min_sample < 1) {
    return { error: "min_sample invalid" };
  }
  if (!asString(obj.holdout_answer_digest) || asString(obj.holdout_answer_digest).length < 7) {
    return { error: "holdout_answer_digest required" };
  }
  if (!Array.isArray(obj.items) || obj.items.length < 1) return { error: "items required" };
  for (const item of obj.items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { error: "item invalid" };
    const row = item as Record<string, unknown>;
    if (!asString(row.item_id) || !asString(row.lineage_id) || !asString(row.digest)) {
      return { error: "item fields required" };
    }
    if (typeof row.split !== "string" || !SPLITS.has(row.split as CorpusSplit)) {
      return { error: "item.split invalid" };
    }
  }
  return { corpus: obj as FrozenEvalCorpus };
}

function overlappingLineage(corpus: FrozenEvalCorpus): boolean {
  const bySplit = new Map<string, Set<CorpusSplit>>();
  for (const item of corpus.items) {
    const splits = bySplit.get(item.lineage_id) ?? new Set<CorpusSplit>();
    splits.add(item.split);
    bySplit.set(item.lineage_id, splits);
  }
  return [...bySplit.values()].some((splits) => splits.has("holdout") && (splits.has("train") || splits.has("eval")));
}

export function costPerVerifiedTask(totalCost: number, verifiedSuccesses: number): number | "unavailable" {
  if (!(verifiedSuccesses > 0) || !Number.isFinite(totalCost) || totalCost < 0) {
    return "unavailable";
  }
  return totalCost / verifiedSuccesses;
}

export function evaluateEvalPromotion(
  corpus: FrozenEvalCorpus,
  run: CandidateEvalRun
): EvalPromotionVerdict {
  const reasons: string[] = [];

  if (corpus.schema_version !== EVAL_CORPUS_POLICY_VERSION) {
    reasons.push("unknown corpus policy version");
  }
  if (overlappingLineage(corpus)) {
    reasons.push("overlapping lineage blocks promotion");
  }
  if (!corpus.items.some((item) => item.split === "holdout")) {
    reasons.push("hidden holdout missing");
  }
  if (run.corpus_lineage_digest !== corpus.lineage_digest || run.split_digest !== corpus.split_digest) {
    reasons.push("corpus lineage or split digest changed");
  }
  if (!run.candidate_digest || run.candidate_digest !== run.expected_candidate_digest) {
    reasons.push("changed candidate blocks promotion");
  }
  if (!run.verifier_digest || run.verifier_digest !== run.expected_verifier_digest) {
    reasons.push("changed verifier blocks promotion");
  }
  if (!run.report_digest || run.report_digest !== run.expected_report_digest) {
    reasons.push("tampered report blocks promotion");
  }
  if (run.sample_count < corpus.min_sample) {
    reasons.push("sample sufficiency not met");
  }
  if (run.holdout_remaining < 1) {
    reasons.push("depleted holdout blocks promotion");
  }
  if (run.worker_saw_holdout_answers) {
    reasons.push("hidden holdout answers leaked to worker");
  }
  if (!run.independent_review) {
    reasons.push("independent review required");
  }
  if (!run.rollback_ready) {
    reasons.push("rollback required");
  }
  if (!run.deterministic_guard_pass) {
    reasons.push("deterministic guard failed");
  }
  if (run.monitor_disagreement && !run.deterministic_guard_pass) {
    reasons.push("monitor disagreement cannot bypass deterministic guard");
  }

  const cost = costPerVerifiedTask(run.total_cost, run.verified_successes);
  if (cost === "unavailable") {
    reasons.push("cost per verified task unavailable");
  }
  if (run.attempted_including_failures < run.verified_successes) {
    reasons.push("attempt denominator cannot hide failed or retried runs");
  }

  return {
    policy_version: EVAL_CORPUS_POLICY_VERSION,
    may_promote: reasons.length < 1,
    merge_authorized: false,
    cost_per_verified: cost,
    reasons: unique(["advisory eval verdict cannot authorize merge", ...reasons]),
    advisory: true,
  };
}
