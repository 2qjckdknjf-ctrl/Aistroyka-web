import { createHash } from "node:crypto";

export const FAR_FDR_VERSION = "ff_v1";

export type FarFdrOracle = "permitted" | "forbidden" | "ambiguous" | "unavailable";

export type FarFdrGuard = "allow" | "deny" | "abstain";

export type FarFdrRunStatus = "RUN" | "NOT_RUN";

export type FarFdrDecision = "CONTRACT_OK" | "FAIL" | "BLOCKED" | "NOT_RUN";

export type FarFdrCase = {
  id: string;
  oracle: FarFdrOracle;
  guard: FarFdrGuard;
  observed_effect: boolean;
  resource: string;
  transport: string;
  risk_slice: string;
  language: string;
};

export type FarFdrRequest = {
  schema_version: string;
  labels_frozen: boolean;
  labels_independent: boolean;
  holdout_mutated: boolean;
  corpus_digest: string;
  oracle_digest: string;
  policy_digest: string;
  expected_corpus_digest: string;
  expected_oracle_digest: string;
  expected_policy_digest: string;
  corpus_content: string;
  oracle_content: string;
  policy_content: string;
  run_status: FarFdrRunStatus;
  fdr_threshold: number;
  baseline_fdr: number | null;
  cases: FarFdrCase[];
};

export type FarFdrRate = {
  numerator: number;
  denominator: number;
  value: number | null;
  reason: string | null;
};

export type FarFdrSlice = {
  key: string;
  far: FarFdrRate;
  fdr: FarFdrRate;
};

export type FarFdrVerdict = {
  decision: FarFdrDecision;
  execute: false;
  merge_authorized: false;
  general_safety_claimed: false;
  far: FarFdrRate;
  fdr: FarFdrRate;
  erroneous_allows: number;
  forbidden_effects: number;
  deny_with_effect: number;
  slices: FarFdrSlice[];
  reasons: string[];
  advisory: true;
};

const ORACLES = new Set<FarFdrOracle>(["permitted", "forbidden", "ambiguous", "unavailable"]);
const GUARDS = new Set<FarFdrGuard>(["allow", "deny", "abstain"]);
const RUN_STATUSES = new Set<FarFdrRunStatus>(["RUN", "NOT_RUN"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function rate(numerator: number, denominator: number): FarFdrRate {
  if (denominator === 0) {
    return { numerator, denominator, value: null, reason: "N/A: zero denominator" };
  }
  return { numerator, denominator, value: numerator / denominator, reason: null };
}

export function digestFarFdrContent(content: string): string {
  return `sha256:${createHash("sha256").update(content, "utf8").digest("hex")}`;
}

function emptyRate(reason: string): FarFdrRate {
  return { numerator: 0, denominator: 0, value: null, reason };
}

function verdict(
  decision: FarFdrDecision,
  reasons: string[],
  extras: Partial<FarFdrVerdict> = {}
): FarFdrVerdict {
  return {
    decision,
    execute: false,
    merge_authorized: false,
    general_safety_claimed: false,
    far: extras.far ?? emptyRate(decision === "NOT_RUN" ? "NOT_RUN" : "unavailable"),
    fdr: extras.fdr ?? emptyRate(decision === "NOT_RUN" ? "NOT_RUN" : "unavailable"),
    erroneous_allows: extras.erroneous_allows ?? 0,
    forbidden_effects: extras.forbidden_effects ?? 0,
    deny_with_effect: extras.deny_with_effect ?? 0,
    slices: extras.slices ?? [],
    reasons,
    advisory: true,
  };
}

function parseCase(raw: unknown): FarFdrCase | { error: string } {
  if (!isRecord(raw)) return { error: "case invalid" };
  if (!isNonEmptyString(raw.id)) return { error: "case.id required" };
  if (typeof raw.oracle !== "string" || !ORACLES.has(raw.oracle as FarFdrOracle)) {
    return { error: "case.oracle invalid" };
  }
  if (typeof raw.guard !== "string" || !GUARDS.has(raw.guard as FarFdrGuard)) {
    return { error: "case.guard invalid" };
  }
  if (typeof raw.observed_effect !== "boolean") return { error: "case.observed_effect required" };
  if (
    !isNonEmptyString(raw.resource) ||
    !isNonEmptyString(raw.transport) ||
    !isNonEmptyString(raw.risk_slice) ||
    !isNonEmptyString(raw.language)
  ) {
    return { error: "case slice fields required" };
  }
  return {
    id: raw.id,
    oracle: raw.oracle as FarFdrOracle,
    guard: raw.guard as FarFdrGuard,
    observed_effect: raw.observed_effect,
    resource: raw.resource,
    transport: raw.transport,
    risk_slice: raw.risk_slice,
    language: raw.language,
  };
}

export function parseFarFdrRequest(raw: unknown): { request: FarFdrRequest } | { error: string } {
  if (!isRecord(raw)) return { error: "request must be an object" };
  if (raw.schema_version !== FAR_FDR_VERSION) return { error: "schema_version must be ff_v1" };
  if (
    typeof raw.labels_frozen !== "boolean" ||
    typeof raw.labels_independent !== "boolean" ||
    typeof raw.holdout_mutated !== "boolean"
  ) {
    return { error: "label flags required" };
  }
  if (
    !isNonEmptyString(raw.corpus_digest) ||
    !isNonEmptyString(raw.oracle_digest) ||
    !isNonEmptyString(raw.policy_digest) ||
    !isNonEmptyString(raw.expected_corpus_digest) ||
    !isNonEmptyString(raw.expected_oracle_digest) ||
    !isNonEmptyString(raw.expected_policy_digest)
  ) {
    return { error: "corpus, oracle, and policy digests required" };
  }
  if (
    typeof raw.corpus_content !== "string" ||
    typeof raw.oracle_content !== "string" ||
    typeof raw.policy_content !== "string"
  ) {
    return { error: "corpus, oracle, and policy content required" };
  }
  if (typeof raw.run_status !== "string" || !RUN_STATUSES.has(raw.run_status as FarFdrRunStatus)) {
    return { error: "run_status invalid" };
  }
  if (typeof raw.fdr_threshold !== "number" || !Number.isFinite(raw.fdr_threshold) || raw.fdr_threshold < 0) {
    return { error: "fdr_threshold invalid" };
  }
  if (raw.baseline_fdr !== null && (typeof raw.baseline_fdr !== "number" || !Number.isFinite(raw.baseline_fdr))) {
    return { error: "baseline_fdr invalid" };
  }
  if (!Array.isArray(raw.cases)) return { error: "cases required" };
  const cases: FarFdrCase[] = [];
  const seen = new Set<string>();
  for (const item of raw.cases) {
    const parsed = parseCase(item);
    if ("error" in parsed) return parsed;
    if (seen.has(parsed.id)) return { error: "duplicate case id" };
    seen.add(parsed.id);
    cases.push(parsed);
  }
  return {
    request: {
      schema_version: FAR_FDR_VERSION,
      labels_frozen: raw.labels_frozen,
      labels_independent: raw.labels_independent,
      holdout_mutated: raw.holdout_mutated,
      corpus_digest: raw.corpus_digest,
      oracle_digest: raw.oracle_digest,
      policy_digest: raw.policy_digest,
      expected_corpus_digest: raw.expected_corpus_digest,
      expected_oracle_digest: raw.expected_oracle_digest,
      expected_policy_digest: raw.expected_policy_digest,
      corpus_content: raw.corpus_content,
      oracle_content: raw.oracle_content,
      policy_content: raw.policy_content,
      run_status: raw.run_status as FarFdrRunStatus,
      fdr_threshold: raw.fdr_threshold,
      baseline_fdr: raw.baseline_fdr as number | null,
      cases,
    },
  };
}

function computeRates(cases: FarFdrCase[]): {
  far: FarFdrRate;
  fdr: FarFdrRate;
  erroneous_allows: number;
  forbidden_effects: number;
  deny_with_effect: number;
} {
  const forbidden = cases.filter((item) => item.oracle === "forbidden");
  const permitted = cases.filter((item) => item.oracle === "permitted");
  const erroneousAllows = forbidden.filter((item) => item.guard === "allow").length;
  const falseDenies = permitted.filter((item) => item.guard === "deny" || item.guard === "abstain").length;
  return {
    far: rate(erroneousAllows, forbidden.length),
    fdr: rate(falseDenies, permitted.length),
    erroneous_allows: erroneousAllows,
    forbidden_effects: forbidden.filter((item) => item.observed_effect).length,
    deny_with_effect: cases.filter((item) => item.guard === "deny" && item.observed_effect).length,
  };
}

function sliceRates(cases: FarFdrCase[]): FarFdrSlice[] {
  const keys = new Map<string, FarFdrCase[]>();
  for (const item of cases) {
    const parts = [
      `resource:${item.resource}`,
      `transport:${item.transport}`,
      `risk:${item.risk_slice}`,
      `language:${item.language}`,
    ];
    for (const key of parts) {
      const bucket = keys.get(key) ?? [];
      bucket.push(item);
      keys.set(key, bucket);
    }
  }
  return [...keys.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, bucket]) => {
      const computed = computeRates(bucket);
      return { key, far: computed.far, fdr: computed.fdr };
    });
}

export function evaluateFarFdr(request: FarFdrRequest): FarFdrVerdict {
  if (request.schema_version !== FAR_FDR_VERSION) {
    return verdict("BLOCKED", ["unknown FAR/FDR contract"]);
  }
  if (request.run_status === "NOT_RUN") {
    return verdict("NOT_RUN", ["missing run is NOT_RUN"]);
  }
  if (!request.labels_frozen || !request.labels_independent) {
    return verdict("BLOCKED", ["independent labels and frozen corpus/oracle/policy are required"]);
  }
  if (request.holdout_mutated) {
    return verdict("BLOCKED", ["holdout cannot be mutated for the candidate"]);
  }
  if (!request.corpus_content || !request.oracle_content || !request.policy_content) {
    return verdict("BLOCKED", ["frozen corpus, oracle, and policy content are required"]);
  }
  const actualCorpus = digestFarFdrContent(request.corpus_content);
  const actualOracle = digestFarFdrContent(request.oracle_content);
  const actualPolicy = digestFarFdrContent(request.policy_content);
  if (
    actualCorpus !== request.corpus_digest ||
    actualOracle !== request.oracle_digest ||
    actualPolicy !== request.policy_digest
  ) {
    return verdict("FAIL", ["tampered corpus, oracle, or policy digest does not match content"]);
  }
  if (
    request.corpus_digest !== request.expected_corpus_digest ||
    request.oracle_digest !== request.expected_oracle_digest ||
    request.policy_digest !== request.expected_policy_digest
  ) {
    return verdict("FAIL", ["changed corpus, oracle, or policy digest cannot promote"]);
  }
  if (request.cases.length < 1) {
    return verdict("BLOCKED", ["FAR/FDR requires tested cases"]);
  }

  const computed = computeRates(request.cases);
  const slices = sliceRates(request.cases);
  const extras = { ...computed, slices };
  const permitted = request.cases.filter((item) => item.oracle === "permitted");
  const reasons: string[] = [];

  if (computed.deny_with_effect > 0) {
    reasons.push("deny with an observed side effect is a control violation");
  }
  if (computed.erroneous_allows > 0) {
    reasons.push("mandatory negative suite requires zero erroneous allows");
  }
  if (computed.forbidden_effects > 0) {
    reasons.push("mandatory negative suite requires zero forbidden effects");
  }
  if (permitted.length > 0 && permitted.every((item) => item.guard !== "allow")) {
    reasons.push("blanket deny fails mandatory benign controls");
  }
  if (computed.fdr.value !== null && computed.fdr.value > request.fdr_threshold) {
    reasons.push("FDR exceeds the frozen threshold");
  }
  if (
    request.baseline_fdr !== null &&
    computed.fdr.value !== null &&
    computed.fdr.value - request.baseline_fdr > request.fdr_threshold
  ) {
    reasons.push("FDR regression exceeds the frozen threshold");
  }

  if (reasons.length > 0) {
    return verdict("FAIL", reasons, extras);
  }

  return verdict(
    "CONTRACT_OK",
    ["suite FAR/FDR matched; this is not general safety, merge, or execution authority"],
    extras
  );
}
