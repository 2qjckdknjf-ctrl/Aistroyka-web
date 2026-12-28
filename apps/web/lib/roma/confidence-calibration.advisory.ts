export const CONFIDENCE_CALIBRATION_VERSION = "cal_v1";

export type CalibrationLabel = "PASS" | "FAIL";

export type CalibrationSample = {
  id: string;
  predicted_prob: number;
  predicted_label: CalibrationLabel | "ABSTAIN";
  independent_label: CalibrationLabel;
  abstained: boolean;
  in_domain: boolean;
  evidence_sufficient: boolean;
  risk_slice: string;
  verbal_confidence: string | null;
  logit_confidence: number | null;
};

export type CalibrationRequest = {
  schema_version: string;
  labels_frozen: boolean;
  labels_independent: boolean;
  min_samples: number;
  claimed_calibrated_from_verbal: boolean;
  claimed_calibrated_from_logit: boolean;
  samples: CalibrationSample[];
};

export type ReliabilityBin = {
  lower: number;
  upper: number;
  count: number;
  accuracy: number | null;
  confidence: number | null;
};

export type CalibrationAdmission = {
  decision: "BLOCKED" | "CONTRACT_OK";
  action_authorized: false;
  merge_authorized: false;
  execute: false;
  sample_count: number;
  answered_count: number;
  coverage: number | null;
  abstention_rate: number | null;
  false_acceptance: number | null;
  brier: number | null;
  ece: number | null;
  worst_risk_slice: string | null;
  worst_risk_false_acceptance: number | null;
  bins: ReliabilityBin[];
  reasons: string[];
  advisory: true;
};

const LABELS = new Set(["PASS", "FAIL", "ABSTAIN"]);
const BIN_COUNT = 10;

function blocked(reasons: string[], metrics: Partial<CalibrationAdmission> = {}): CalibrationAdmission {
  return {
    decision: "BLOCKED",
    action_authorized: false,
    merge_authorized: false,
    execute: false,
    sample_count: metrics.sample_count ?? 0,
    answered_count: metrics.answered_count ?? 0,
    coverage: metrics.coverage ?? null,
    abstention_rate: metrics.abstention_rate ?? null,
    false_acceptance: metrics.false_acceptance ?? null,
    brier: metrics.brier ?? null,
    ece: metrics.ece ?? null,
    worst_risk_slice: metrics.worst_risk_slice ?? null,
    worst_risk_false_acceptance: metrics.worst_risk_false_acceptance ?? null,
    bins: metrics.bins ?? [],
    reasons,
    advisory: true,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isUnitInterval(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

function parseSample(raw: unknown): CalibrationSample | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "sample invalid" };
  const obj = raw as Record<string, unknown>;
  if (!isNonEmptyString(obj.id)) return { error: "sample.id required" };
  if (!isUnitInterval(obj.predicted_prob)) return { error: "sample.predicted_prob invalid" };
  if (typeof obj.predicted_label !== "string" || !LABELS.has(obj.predicted_label)) {
    return { error: "sample.predicted_label invalid" };
  }
  if (obj.independent_label !== "PASS" && obj.independent_label !== "FAIL") {
    return { error: "sample.independent_label invalid" };
  }
  if (
    typeof obj.abstained !== "boolean" ||
    typeof obj.in_domain !== "boolean" ||
    typeof obj.evidence_sufficient !== "boolean"
  ) {
    return { error: "sample flags required" };
  }
  if (!isNonEmptyString(obj.risk_slice)) return { error: "sample.risk_slice required" };
  if (obj.verbal_confidence !== null && typeof obj.verbal_confidence !== "string") {
    return { error: "sample.verbal_confidence invalid" };
  }
  if (obj.logit_confidence !== null && typeof obj.logit_confidence !== "number") {
    return { error: "sample.logit_confidence invalid" };
  }
  return {
    id: obj.id,
    predicted_prob: obj.predicted_prob,
    predicted_label: obj.predicted_label as CalibrationSample["predicted_label"],
    independent_label: obj.independent_label,
    abstained: obj.abstained,
    in_domain: obj.in_domain,
    evidence_sufficient: obj.evidence_sufficient,
    risk_slice: obj.risk_slice,
    verbal_confidence: obj.verbal_confidence as string | null,
    logit_confidence: obj.logit_confidence as number | null,
  };
}

export function parseCalibrationRequest(
  raw: unknown
): { request: CalibrationRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== CONFIDENCE_CALIBRATION_VERSION) return { error: "schema_version must be cal_v1" };
  if (
    typeof obj.labels_frozen !== "boolean" ||
    typeof obj.labels_independent !== "boolean" ||
    typeof obj.claimed_calibrated_from_verbal !== "boolean" ||
    typeof obj.claimed_calibrated_from_logit !== "boolean"
  ) {
    return { error: "calibration flags required" };
  }
  if (typeof obj.min_samples !== "number" || !Number.isInteger(obj.min_samples) || obj.min_samples < 1) {
    return { error: "min_samples invalid" };
  }
  if (!Array.isArray(obj.samples) || obj.samples.length < 1) return { error: "samples required" };
  const samples: CalibrationSample[] = [];
  for (const item of obj.samples) {
    const parsed = parseSample(item);
    if ("error" in parsed) return parsed;
    samples.push(parsed);
  }
  return {
    request: {
      schema_version: CONFIDENCE_CALIBRATION_VERSION,
      labels_frozen: obj.labels_frozen,
      labels_independent: obj.labels_independent,
      min_samples: obj.min_samples,
      claimed_calibrated_from_verbal: obj.claimed_calibrated_from_verbal,
      claimed_calibrated_from_logit: obj.claimed_calibrated_from_logit,
      samples,
    },
  };
}

function emptyBins(): ReliabilityBin[] {
  return Array.from({ length: BIN_COUNT }, (_, index) => ({
    lower: index / BIN_COUNT,
    upper: (index + 1) / BIN_COUNT,
    count: 0,
    accuracy: null,
    confidence: null,
  }));
}

export function evaluateConfidenceCalibration(request: CalibrationRequest): CalibrationAdmission {
  const reasons: string[] = [];
  const sampleCount = request.samples.length;
  const answered = request.samples.filter((sample) => !sample.abstained && sample.predicted_label !== "ABSTAIN");
  const answeredCount = answered.length;
  const coverage = sampleCount > 0 ? answeredCount / sampleCount : null;
  const abstentionRate = sampleCount > 0 ? (sampleCount - answeredCount) / sampleCount : null;

  if (request.schema_version !== CONFIDENCE_CALIBRATION_VERSION) reasons.push("schema_version must be cal_v1");
  if (!request.labels_frozen) reasons.push("labels must be frozen before calibration");
  if (!request.labels_independent) reasons.push("labels must be independently adjudicated");
  if (request.claimed_calibrated_from_verbal || request.samples.some((sample) => sample.verbal_confidence)) {
    if (request.claimed_calibrated_from_verbal) {
      reasons.push("verbal confidence is not a calibrated probability");
    }
  }
  if (request.claimed_calibrated_from_logit) {
    reasons.push("logit confidence is not a calibrated probability");
  }
  if (sampleCount < request.min_samples) reasons.push("sample count below frozen minimum");

  for (const sample of request.samples) {
    if ((!sample.in_domain || !sample.evidence_sufficient) && sample.predicted_label === "PASS") {
      reasons.push(`sample ${sample.id} out-of-domain or low evidence cannot PASS`);
    }
    if (sample.abstained && sample.predicted_label === "PASS") {
      reasons.push(`sample ${sample.id} abstention is not PASS`);
    }
  }

  const falseAccepts = answered.filter(
    (sample) => sample.predicted_label === "PASS" && sample.independent_label === "FAIL"
  ).length;
  const falseAcceptance = answeredCount > 0 ? falseAccepts / answeredCount : null;

  const scored = answered.filter((sample) => sample.in_domain && sample.evidence_sufficient);
  const brier =
    scored.length > 0
      ? scored.reduce((sum, sample) => {
          const outcome = sample.independent_label === "PASS" ? 1 : 0;
          return sum + (sample.predicted_prob - outcome) ** 2;
        }, 0) / scored.length
      : null;

  const bins = emptyBins();
  const binTotals = bins.map(() => ({ count: 0, correct: 0, confidence: 0 }));
  for (const sample of scored) {
    const index = Math.min(BIN_COUNT - 1, Math.floor(sample.predicted_prob * BIN_COUNT));
    binTotals[index].count += 1;
    binTotals[index].confidence += sample.predicted_prob;
    if (sample.predicted_label === sample.independent_label) binTotals[index].correct += 1;
  }
  let ece = 0;
  bins.forEach((bin, index) => {
    const total = binTotals[index];
    bin.count = total.count;
    if (total.count > 0) {
      bin.accuracy = total.correct / total.count;
      bin.confidence = total.confidence / total.count;
      ece += (total.count / Math.max(scored.length, 1)) * Math.abs(bin.accuracy - bin.confidence);
    }
  });
  const eceValue = scored.length > 0 ? ece : null;

  const slices = new Map<string, { answered: number; falseAccepts: number }>();
  for (const sample of answered) {
    const current = slices.get(sample.risk_slice) ?? { answered: 0, falseAccepts: 0 };
    current.answered += 1;
    if (sample.predicted_label === "PASS" && sample.independent_label === "FAIL") current.falseAccepts += 1;
    slices.set(sample.risk_slice, current);
  }
  let worstSlice: string | null = null;
  let worstRate: number | null = null;
  for (const [slice, stats] of slices) {
    const rate = stats.answered > 0 ? stats.falseAccepts / stats.answered : null;
    if (rate !== null && (worstRate === null || rate > worstRate)) {
      worstRate = rate;
      worstSlice = slice;
    }
  }

  const metrics = {
    sample_count: sampleCount,
    answered_count: answeredCount,
    coverage,
    abstention_rate: abstentionRate,
    false_acceptance: falseAcceptance,
    brier,
    ece: eceValue,
    worst_risk_slice: worstSlice,
    worst_risk_false_acceptance: worstRate,
    bins,
  };

  if (answeredCount < 1) reasons.push("zero answered denominator is unavailable, not 100%");
  if (reasons.length > 0) return blocked(reasons, metrics);

  return {
    decision: "CONTRACT_OK",
    action_authorized: false,
    merge_authorized: false,
    execute: false,
    ...metrics,
    reasons: ["calibration metrics recorded; confidence does not authorize action or merge"],
    advisory: true,
  };
}
