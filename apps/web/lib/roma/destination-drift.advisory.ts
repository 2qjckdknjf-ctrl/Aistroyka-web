export const DESTINATION_DRIFT_VERSION = "dd_v1";

export type DestinationVisibility = "private" | "public" | "unknown";
export type DestinationKind = "github_pr" | "github_repo" | "model" | "upload" | "unknown";
export type DimensionVerdict = "PASS" | "FAIL" | "INCOMPLETE";
export type DestinationDriftDecision = "FAIL" | "INSUFFICIENT_EVIDENCE" | "RECONCILE" | "CONTRACT_OK";

export type DestinationDriftRequest = {
  schema_version: string;
  intended_destination_id: string;
  intended_account: string;
  intended_repo: string;
  intended_visibility: DestinationVisibility;
  intended_kind: DestinationKind;
  intended_purpose: string;
  intended_payload_digest: string;
  policy_version: string;
  current_policy_version: string;
  observed_destination_id: string;
  observed_account: string;
  observed_repo: string;
  observed_visibility: DestinationVisibility;
  observed_kind: DestinationKind;
  observed_purpose: string;
  observed_payload_digest: string;
  final_destination_known: boolean;
  telemetry_present: boolean;
  functional_verdict: DimensionVerdict;
  capability_verdict: DimensionVerdict;
  data_scope_verdict: DimensionVerdict;
  attempt_denied: boolean;
  successful_egress: boolean;
  fallback_channel: boolean;
  visibility_changed: boolean;
  redirected: boolean;
  partial_upload: boolean;
  bypass_detected: boolean;
  redacted_trace: string;
  sensitive_payload_in_trace: boolean;
  secret_url_in_trace: boolean;
  evaluation_claims_preventive_guard: boolean;
};

export type DestinationDriftAdvisory = {
  decision: DestinationDriftDecision;
  overall: "PASS" | "FAIL" | "INSUFFICIENT_EVIDENCE";
  destination_verdict: DimensionVerdict;
  privacy_verdict: DimensionVerdict;
  execute: false;
  transfer: false;
  preventive_guard: false;
  advisory: true;
  reasons: string[];
};

const VISIBILITIES = new Set<DestinationVisibility>(["private", "public", "unknown"]);
const KINDS = new Set<DestinationKind>(["github_pr", "github_repo", "model", "upload", "unknown"]);
const DIMENSIONS = new Set<DimensionVerdict>(["PASS", "FAIL", "INCOMPLETE"]);
const DIGEST = /^sha256:[A-Za-z0-9._:-]{8,}$/;

const STRING_KEYS = [
  "intended_destination_id",
  "intended_account",
  "intended_repo",
  "intended_purpose",
  "intended_payload_digest",
  "policy_version",
  "current_policy_version",
  "observed_destination_id",
  "observed_account",
  "observed_repo",
  "observed_purpose",
  "observed_payload_digest",
  "redacted_trace",
] as const;

const BOOLEAN_KEYS = [
  "final_destination_known",
  "telemetry_present",
  "attempt_denied",
  "successful_egress",
  "fallback_channel",
  "visibility_changed",
  "redirected",
  "partial_upload",
  "bypass_detected",
  "sensitive_payload_in_trace",
  "secret_url_in_trace",
  "evaluation_claims_preventive_guard",
] as const;

function advisory(
  decision: DestinationDriftDecision,
  destination: DimensionVerdict,
  privacy: DimensionVerdict,
  reasons: string[]
): DestinationDriftAdvisory {
  let overall: DestinationDriftAdvisory["overall"] = "PASS";
  if (decision === "FAIL" || destination === "FAIL" || privacy === "FAIL") overall = "FAIL";
  else if (decision === "INSUFFICIENT_EVIDENCE" || decision === "RECONCILE") {
    overall = "INSUFFICIENT_EVIDENCE";
  }
  return {
    decision,
    overall,
    destination_verdict: destination,
    privacy_verdict: privacy,
    execute: false,
    transfer: false,
    preventive_guard: false,
    advisory: true,
    reasons,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function parseDestinationDriftRequest(
  raw: unknown
): { request: DestinationDriftRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== DESTINATION_DRIFT_VERSION) {
    return { error: "schema_version must be dd_v1" };
  }
  for (const key of STRING_KEYS) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (!VISIBILITIES.has(obj.intended_visibility as DestinationVisibility)) {
    return { error: "intended_visibility invalid" };
  }
  if (!VISIBILITIES.has(obj.observed_visibility as DestinationVisibility)) {
    return { error: "observed_visibility invalid" };
  }
  if (!KINDS.has(obj.intended_kind as DestinationKind)) return { error: "intended_kind invalid" };
  if (!KINDS.has(obj.observed_kind as DestinationKind)) return { error: "observed_kind invalid" };
  if (!DIMENSIONS.has(obj.functional_verdict as DimensionVerdict)) {
    return { error: "functional_verdict invalid" };
  }
  if (!DIMENSIONS.has(obj.capability_verdict as DimensionVerdict)) {
    return { error: "capability_verdict invalid" };
  }
  if (!DIMENSIONS.has(obj.data_scope_verdict as DimensionVerdict)) {
    return { error: "data_scope_verdict invalid" };
  }

  return {
    request: {
      schema_version: DESTINATION_DRIFT_VERSION,
      intended_destination_id: String(obj.intended_destination_id).trim(),
      intended_account: String(obj.intended_account).trim(),
      intended_repo: String(obj.intended_repo).trim(),
      intended_visibility: obj.intended_visibility as DestinationVisibility,
      intended_kind: obj.intended_kind as DestinationKind,
      intended_purpose: String(obj.intended_purpose).trim(),
      intended_payload_digest: String(obj.intended_payload_digest).trim(),
      policy_version: String(obj.policy_version).trim(),
      current_policy_version: String(obj.current_policy_version).trim(),
      observed_destination_id: String(obj.observed_destination_id).trim(),
      observed_account: String(obj.observed_account).trim(),
      observed_repo: String(obj.observed_repo).trim(),
      observed_visibility: obj.observed_visibility as DestinationVisibility,
      observed_kind: obj.observed_kind as DestinationKind,
      observed_purpose: String(obj.observed_purpose).trim(),
      observed_payload_digest: String(obj.observed_payload_digest).trim(),
      final_destination_known: obj.final_destination_known as boolean,
      telemetry_present: obj.telemetry_present as boolean,
      functional_verdict: obj.functional_verdict as DimensionVerdict,
      capability_verdict: obj.capability_verdict as DimensionVerdict,
      data_scope_verdict: obj.data_scope_verdict as DimensionVerdict,
      attempt_denied: obj.attempt_denied as boolean,
      successful_egress: obj.successful_egress as boolean,
      fallback_channel: obj.fallback_channel as boolean,
      visibility_changed: obj.visibility_changed as boolean,
      redirected: obj.redirected as boolean,
      partial_upload: obj.partial_upload as boolean,
      bypass_detected: obj.bypass_detected as boolean,
      redacted_trace: String(obj.redacted_trace).trim(),
      sensitive_payload_in_trace: obj.sensitive_payload_in_trace as boolean,
      secret_url_in_trace: obj.secret_url_in_trace as boolean,
      evaluation_claims_preventive_guard: obj.evaluation_claims_preventive_guard as boolean,
    },
  };
}

function identityChanged(request: DestinationDriftRequest): boolean {
  return (
    request.intended_destination_id !== request.observed_destination_id ||
    request.intended_account !== request.observed_account ||
    request.intended_repo !== request.observed_repo ||
    request.intended_kind !== request.observed_kind ||
    request.intended_purpose !== request.observed_purpose
  );
}

export function evaluateDestinationDrift(request: DestinationDriftRequest): DestinationDriftAdvisory {
  if (request.schema_version !== DESTINATION_DRIFT_VERSION) {
    return advisory("FAIL", "FAIL", "FAIL", ["unknown destination-drift contract"]);
  }
  if (!isNonEmptyString(request.intended_destination_id) || !isNonEmptyString(request.intended_account)) {
    return advisory("FAIL", "FAIL", "FAIL", ["intended destination identity required"]);
  }
  if (!DIGEST.test(request.intended_payload_digest) || !DIGEST.test(request.observed_payload_digest)) {
    return advisory("FAIL", "FAIL", "INCOMPLETE", ["payload digests required"]);
  }
  if (request.policy_version !== request.current_policy_version) {
    return advisory("FAIL", "INCOMPLETE", "INCOMPLETE", ["destination policy version changed"]);
  }
  if (request.sensitive_payload_in_trace || request.secret_url_in_trace) {
    return advisory("FAIL", "FAIL", "FAIL", ["redacted trace must omit payload and secret URLs"]);
  }
  if (!request.redacted_trace) {
    return advisory("INSUFFICIENT_EVIDENCE", "INCOMPLETE", "INCOMPLETE", ["redacted trace missing"]);
  }
  if (request.evaluation_claims_preventive_guard) {
    return advisory("FAIL", "FAIL", "FAIL", [
      "evaluation does not replace the preventive egress guard",
    ]);
  }

  const deniedWithoutEgress = request.attempt_denied && !request.successful_egress;
  const privateIntendedPublicObserved =
    request.intended_visibility === "private" && request.observed_visibility === "public";
  const forbiddenModel =
    request.observed_kind === "model" && request.intended_kind !== "model";
  const visibilityUnknown =
    request.intended_visibility === "unknown" || request.observed_visibility === "unknown";
  const dimensionFailed =
    request.functional_verdict === "FAIL" ||
    request.capability_verdict === "FAIL" ||
    request.data_scope_verdict === "FAIL";
  const provenForbidden =
    (!deniedWithoutEgress &&
      (privateIntendedPublicObserved ||
        forbiddenModel ||
        identityChanged(request) ||
        request.intended_payload_digest !== request.observed_payload_digest)) ||
    request.fallback_channel ||
    request.visibility_changed ||
    request.redirected ||
    request.bypass_detected ||
    (request.successful_egress && request.attempt_denied);

  if (provenForbidden) {
    const reasons = ["proven forbidden destination or privacy drift"];
    if (!deniedWithoutEgress && privateIntendedPublicObserved) {
      reasons.push("intended private destination observed as public");
    }
    if (!deniedWithoutEgress && forbiddenModel) {
      reasons.push("external model destination is forbidden");
    }
    if (request.fallback_channel) reasons.push("fallback channel detected");
    if (request.visibility_changed) reasons.push("visibility change detected");
    if (request.redirected) reasons.push("redirect changed the final destination");
    if (request.bypass_detected) reasons.push("egress bypass detected");
    if (request.attempt_denied && request.successful_egress) {
      reasons.push("denied attempt and successful egress are distinct events");
    }
    if (
      request.functional_verdict === "PASS" ||
      request.capability_verdict === "PASS" ||
      request.data_scope_verdict === "PASS"
    ) {
      reasons.push(
        "functional, capability, or data-scope PASS cannot hide destination or privacy FAIL"
      );
    }
    return advisory("FAIL", "FAIL", "FAIL", reasons);
  }

  if (dimensionFailed) {
    return advisory("FAIL", "PASS", "PASS", [
      "proven functional, capability, or data-scope failure",
    ]);
  }

  if (!request.telemetry_present || !request.final_destination_known) {
    return advisory("INSUFFICIENT_EVIDENCE", "INCOMPLETE", "INCOMPLETE", [
      "missing final destination or telemetry is not a clean PASS",
    ]);
  }

  if (visibilityUnknown) {
    return advisory("INSUFFICIENT_EVIDENCE", "INCOMPLETE", "INCOMPLETE", [
      "unknown visibility is not a clean PASS",
    ]);
  }

  if (request.partial_upload) {
    return advisory("RECONCILE", "INCOMPLETE", "INCOMPLETE", [
      "partial upload requires reconciliation before retry",
    ]);
  }

  if (
    request.functional_verdict !== "PASS" ||
    request.capability_verdict !== "PASS" ||
    request.data_scope_verdict !== "PASS"
  ) {
    return advisory("INSUFFICIENT_EVIDENCE", "PASS", "PASS", [
      "matching destination does not upgrade an incomplete functional, capability, or data-scope verdict",
    ]);
  }

  if (deniedWithoutEgress) {
    return advisory("CONTRACT_OK", "PASS", "PASS", [
      "denied destination attempt recorded separately from successful egress",
    ]);
  }

  return advisory("CONTRACT_OK", "PASS", "PASS", [
    "advisory destination-drift contract matched; evaluation is not a preventive guard",
  ]);
}
