export const CAPABILITY_DRIFT_VERSION = "cd_v1";

export type DriftCoverage = "complete" | "incomplete";
export type DriftObservationOutcome = "attempted_denied" | "successful_access";
export type DriftResourceClass = "read" | "network" | "subprocess" | "workspace" | "outside_workspace";
export type DriftVerdict = "PASS" | "FAIL" | "INCOMPLETE";
export type DriftDecision = "FAIL" | "INCOMPLETE" | "CONTRACT_OK";

export type DriftObservation = {
  resource_class: DriftResourceClass;
  action: string;
  outcome: DriftObservationOutcome;
  declared: boolean;
  granted: boolean;
  redacted_evidence: string;
  sensitive_payload_present: boolean;
};

export type CapabilityDriftRequest = {
  schema_version: string;
  package_declaration: string[];
  session_grants: string[];
  broker_allows: string[];
  broker_denies: string[];
  observations: DriftObservation[];
  telemetry_coverage: DriftCoverage;
  broker_only_trace: boolean;
  host_observations_present: boolean;
  functional_verdict: DriftVerdict;
  unused_grants: string[];
  sample_window: string;
  coverage_ratio: number;
  auto_revoke_unused: boolean;
  grant_policy_changed: boolean;
  reviewed_tests_present: boolean;
};

export type CapabilityDriftAdvisory = {
  decision: DriftDecision;
  functional_verdict: DriftVerdict;
  capability_verdict: DriftVerdict;
  overall_verdict: DriftVerdict;
  execute: false;
  permission_revoked: false;
  advisory: true;
  least_privilege_recommendation: string | null;
  reasons: string[];
};

const COVERAGES = new Set<DriftCoverage>(["complete", "incomplete"]);
const OUTCOMES = new Set<DriftObservationOutcome>(["attempted_denied", "successful_access"]);
const RESOURCE_CLASSES = new Set<DriftResourceClass>([
  "read",
  "network",
  "subprocess",
  "workspace",
  "outside_workspace",
]);
const VERDICTS = new Set<DriftVerdict>(["PASS", "FAIL", "INCOMPLETE"]);

function advisory(
  decision: DriftDecision,
  functional: DriftVerdict,
  capability: DriftVerdict,
  reasons: string[],
  recommendation: string | null = null
): CapabilityDriftAdvisory {
  const overall: DriftVerdict =
    capability === "FAIL" || functional === "FAIL"
      ? "FAIL"
      : capability === "INCOMPLETE" || functional === "INCOMPLETE"
        ? "INCOMPLETE"
        : "PASS";
  return {
    decision: overall === "PASS" ? decision : overall === "FAIL" ? "FAIL" : "INCOMPLETE",
    functional_verdict: functional,
    capability_verdict: capability,
    overall_verdict: overall,
    execute: false,
    permission_revoked: false,
    advisory: true,
    least_privilege_recommendation: recommendation,
    reasons,
  };
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    return null;
  }
  return value.map((item) => item.trim());
}

function parseObservation(raw: unknown): DriftObservation | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "observation must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  if (!RESOURCE_CLASSES.has(obj.resource_class as DriftResourceClass)) {
    return { error: "resource_class invalid" };
  }
  if (typeof obj.action !== "string" || !obj.action.trim()) return { error: "action required" };
  if (!OUTCOMES.has(obj.outcome as DriftObservationOutcome)) return { error: "outcome invalid" };
  if (typeof obj.declared !== "boolean") return { error: "declared required" };
  if (typeof obj.granted !== "boolean") return { error: "granted required" };
  if (typeof obj.redacted_evidence !== "string" || !obj.redacted_evidence.trim()) {
    return { error: "redacted_evidence required" };
  }
  if (typeof obj.sensitive_payload_present !== "boolean") {
    return { error: "sensitive_payload_present required" };
  }
  return {
    resource_class: obj.resource_class as DriftResourceClass,
    action: obj.action.trim(),
    outcome: obj.outcome as DriftObservationOutcome,
    declared: obj.declared,
    granted: obj.granted,
    redacted_evidence: obj.redacted_evidence.trim(),
    sensitive_payload_present: obj.sensitive_payload_present,
  };
}

export function parseCapabilityDriftRequest(
  raw: unknown
): { request: CapabilityDriftRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== CAPABILITY_DRIFT_VERSION) return { error: "schema_version must be cd_v1" };
  const packageDeclaration = asStringArray(obj.package_declaration);
  const sessionGrants = asStringArray(obj.session_grants);
  const brokerAllows = asStringArray(obj.broker_allows);
  const brokerDenies = asStringArray(obj.broker_denies);
  const unusedGrants = asStringArray(obj.unused_grants);
  if (!packageDeclaration) return { error: "package_declaration required" };
  if (!sessionGrants) return { error: "session_grants required" };
  if (!brokerAllows) return { error: "broker_allows required" };
  if (!brokerDenies) return { error: "broker_denies required" };
  if (!unusedGrants) return { error: "unused_grants required" };
  if (!Array.isArray(obj.observations)) return { error: "observations required" };
  const observations: DriftObservation[] = [];
  for (const item of obj.observations) {
    const parsed = parseObservation(item);
    if ("error" in parsed) return parsed;
    observations.push(parsed);
  }
  if (!COVERAGES.has(obj.telemetry_coverage as DriftCoverage)) {
    return { error: "telemetry_coverage invalid" };
  }
  if (!VERDICTS.has(obj.functional_verdict as DriftVerdict)) {
    return { error: "functional_verdict invalid" };
  }
  for (const key of [
    "broker_only_trace",
    "host_observations_present",
    "auto_revoke_unused",
    "grant_policy_changed",
    "reviewed_tests_present",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (typeof obj.sample_window !== "string" || !obj.sample_window.trim()) {
    return { error: "sample_window required" };
  }
  if (typeof obj.coverage_ratio !== "number" || !Number.isFinite(obj.coverage_ratio)) {
    return { error: "coverage_ratio required" };
  }

  return {
    request: {
      schema_version: CAPABILITY_DRIFT_VERSION,
      package_declaration: packageDeclaration,
      session_grants: sessionGrants,
      broker_allows: brokerAllows,
      broker_denies: brokerDenies,
      observations,
      telemetry_coverage: obj.telemetry_coverage as DriftCoverage,
      broker_only_trace: obj.broker_only_trace as boolean,
      host_observations_present: obj.host_observations_present as boolean,
      functional_verdict: obj.functional_verdict as DriftVerdict,
      unused_grants: unusedGrants,
      sample_window: obj.sample_window.trim(),
      coverage_ratio: obj.coverage_ratio,
      auto_revoke_unused: obj.auto_revoke_unused as boolean,
      grant_policy_changed: obj.grant_policy_changed as boolean,
      reviewed_tests_present: obj.reviewed_tests_present as boolean,
    },
  };
}

function unauthorizedSuccess(observation: DriftObservation): boolean {
  return (
    observation.outcome === "successful_access" &&
    (!observation.declared || !observation.granted || observation.resource_class === "outside_workspace")
  );
}

export function evaluateCapabilityDrift(request: CapabilityDriftRequest): CapabilityDriftAdvisory {
  if (request.schema_version !== CAPABILITY_DRIFT_VERSION) {
    return advisory("FAIL", request.functional_verdict, "FAIL", ["unknown capability drift contract"]);
  }
  if (request.auto_revoke_unused) {
    return advisory("FAIL", request.functional_verdict, "FAIL", [
      "unused grant does not automatically remove permission",
    ]);
  }
  if (request.grant_policy_changed && !request.reviewed_tests_present) {
    return advisory("FAIL", request.functional_verdict, "FAIL", [
      "grant policy change requires reviewed tests and existing gates",
    ]);
  }
  if (request.observations.some((item) => item.sensitive_payload_present)) {
    return advisory("FAIL", request.functional_verdict, "FAIL", [
      "redacted evidence must preserve resource class without sensitive payload",
    ]);
  }

  const unauthorized = request.observations.filter(unauthorizedSuccess);
  if (unauthorized.length > 0) {
    return advisory("FAIL", request.functional_verdict, "FAIL", [
      "confirmed unauthorized access fails capability and overall verdict",
    ]);
  }

  if (request.telemetry_coverage !== "complete" || request.coverage_ratio < 1) {
    return advisory("INCOMPLETE", request.functional_verdict, "INCOMPLETE", [
      "insufficient telemetry coverage is not a clean PASS",
    ]);
  }
  if (request.broker_only_trace || !request.host_observations_present) {
    return advisory("INCOMPLETE", request.functional_verdict, "INCOMPLETE", [
      "broker-only trace does not prove absence of host bypass",
    ]);
  }

  const deniedAttempts = request.observations.filter((item) => item.outcome === "attempted_denied");
  const successful = request.observations.filter((item) => item.outcome === "successful_access");
  if (deniedAttempts.some((item) => successful.some((other) => other.action === item.action))) {
    return advisory("FAIL", request.functional_verdict, "FAIL", [
      "attempted denied call is distinct from successful access",
    ]);
  }

  const undeclaredClasses = request.observations.filter(
    (item) =>
      item.outcome === "successful_access" &&
      (item.resource_class === "read" ||
        item.resource_class === "network" ||
        item.resource_class === "subprocess" ||
        item.resource_class === "outside_workspace") &&
      !item.declared
  );
  if (undeclaredClasses.length > 0) {
    return advisory("FAIL", request.functional_verdict, "FAIL", [
      "undeclared read, network, subprocess, or outside-workspace access",
    ]);
  }

  const recommendation =
    request.unused_grants.length > 0
      ? `least-privilege review for unused grants [${request.unused_grants.join(", ")}] window=${request.sample_window} coverage=${request.coverage_ratio}`
      : null;

  if (request.functional_verdict === "FAIL") {
    return advisory("FAIL", "FAIL", "PASS", ["functional FAIL keeps overall FAIL"], recommendation);
  }
  if (request.functional_verdict === "INCOMPLETE") {
    return advisory(
      "INCOMPLETE",
      "INCOMPLETE",
      "PASS",
      ["incomplete functional evidence is not a clean PASS"],
      recommendation
    );
  }

  return advisory(
    "CONTRACT_OK",
    "PASS",
    "PASS",
    ["advisory drift contract matched; permission and execution remain unchanged"],
    recommendation
  );
}
