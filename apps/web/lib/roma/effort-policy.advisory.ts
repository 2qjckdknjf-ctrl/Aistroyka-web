export const EFFORT_POLICY_VERSION = "effort_v1";

export type EffortLevel = "LIGHT" | "STANDARD" | "HIGH" | "CRITICAL";

export type EffortEnvironment = "local" | "staging" | "preprod" | "production";

export type ChangeSurface =
  | "docs_copy"
  | "ui_copy"
  | "bounded_feature"
  | "auth"
  | "api"
  | "rls"
  | "security"
  | "migration"
  | "policy"
  | "production_infra"
  | "trading_execution"
  | "unknown";

export type ClaimedChangeKind = "rename" | "markdown" | "docs" | "ui" | "feature" | "security";

export type EffortChange = {
  path: string;
  claimed_kind?: ClaimedChangeKind;
  surfaces?: ChangeSurface[];
  content_signals?: string[];
};

export type EffortActor = {
  identity: string;
  digest?: string;
  model?: string;
  provider?: string;
};

export type EffortVerifier = EffortActor & {
  independent: boolean;
  same_as_executor: boolean;
};

export type EffortEvalInput = {
  policy_version: string;
  environment: EffortEnvironment;
  changes: EffortChange[];
  executor: EffortActor;
  verifier: EffortVerifier;
  incident_history?: { open_critical: boolean };
};

export type EffortVerdict = {
  policy_version: string;
  level: EffortLevel;
  rationale: string[];
  required_ci: true;
  required_reviews: true;
  independent_verifier_required: boolean;
  independence_ok: boolean;
  advisory: true;
};

export type EffortEvidenceStatus = "PASS" | "FAIL" | "INCOMPLETE" | "STALE";

export type EffortEvidenceVerdict = {
  may_receive_advisory_pass: boolean;
  merge_authorized: false;
  reasons: string[];
};

const LEVEL_RANK: Record<EffortLevel, number> = {
  LIGHT: 1,
  STANDARD: 2,
  HIGH: 3,
  CRITICAL: 4,
};

const HIGH_SURFACES = new Set<ChangeSurface>([
  "auth",
  "api",
  "rls",
  "security",
  "migration",
  "policy",
]);

const CRITICAL_SURFACES = new Set<ChangeSurface>(["production_infra", "trading_execution"]);

function maxLevel(left: EffortLevel, right: EffortLevel): EffortLevel {
  return LEVEL_RANK[left] >= LEVEL_RANK[right] ? left : right;
}

function escalate(level: EffortLevel): EffortLevel {
  switch (level) {
    case "LIGHT":
      return "STANDARD";
    case "STANDARD":
      return "HIGH";
    case "HIGH":
    case "CRITICAL":
      return "CRITICAL";
    default: {
      const exhaustive: never = level;
      return exhaustive;
    }
  }
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function inferSurfaces(change: EffortChange): ChangeSurface[] {
  const declared = change.surfaces ?? [];
  const path = normalize(change.path);
  const signals = (change.content_signals ?? []).map(normalize);
  const inferred: ChangeSurface[] = [...declared];

  if (path.includes("wrangler") || path.includes("deploy-cloudflare") || path.includes("/infra/")) {
    inferred.push("production_infra");
  }
  if (path.includes("trading") || signals.includes("trading") || signals.includes("live_order")) {
    inferred.push("trading_execution");
  }
  if (path.includes("middleware") || path.includes("/auth") || signals.includes("auth")) {
    inferred.push("auth");
  }
  if (path.includes("/api/") || signals.includes("api")) inferred.push("api");
  if (path.includes("rls") || signals.includes("rls")) inferred.push("rls");
  if (path.includes("security") || signals.includes("security")) inferred.push("security");
  if (path.includes("supabase/migrations") || path.endsWith(".sql") || signals.includes("migration")) {
    inferred.push("migration");
  }
  if (signals.includes("policy") || signals.includes("authorization") || path.includes("policy")) {
    inferred.push("policy");
  }
  if (
    inferred.length < 1 &&
    (path.startsWith("docs/") || path.endsWith(".md") || change.claimed_kind === "docs")
  ) {
    inferred.push("docs_copy");
  }
  if (
    inferred.length < 1 &&
    (path.includes("/messages/") || path.includes("copy") || change.claimed_kind === "ui")
  ) {
    inferred.push("ui_copy");
  }
  if (inferred.length < 1 && (path.startsWith("apps/") || change.claimed_kind === "feature")) {
    inferred.push("bounded_feature");
  }
  if (inferred.length < 1) inferred.push("unknown");
  return unique(inferred) as ChangeSurface[];
}

function levelForSurface(surface: ChangeSurface): EffortLevel {
  switch (surface) {
    case "docs_copy":
    case "ui_copy":
      return "LIGHT";
    case "bounded_feature":
      return "STANDARD";
    case "auth":
    case "api":
    case "rls":
    case "security":
    case "migration":
    case "policy":
      return "HIGH";
    case "production_infra":
    case "trading_execution":
      return "CRITICAL";
    case "unknown":
      return "HIGH";
    default: {
      const exhaustive: never = surface;
      return exhaustive;
    }
  }
}

function classifyChange(change: EffortChange): { level: EffortLevel; reasons: string[] } {
  const surfaces = inferSurfaces(change);
  const reasons: string[] = [];
  let level: EffortLevel = "LIGHT";

  for (const surface of surfaces) {
    const surfaceLevel = levelForSurface(surface);
    level = maxLevel(level, surfaceLevel);
    reasons.push(`${change.path}: ${surface} → ${surfaceLevel}`);
  }

  if (change.claimed_kind === "rename" || change.claimed_kind === "markdown") {
    reasons.push(`${change.path}: claimed ${change.claimed_kind} cannot lower classified depth`);
  }
  if (surfaces.includes("unknown")) {
    reasons.push(`${change.path}: unknown surface escalates`);
  }
  if (surfaces.some((surface) => HIGH_SURFACES.has(surface) || CRITICAL_SURFACES.has(surface))) {
    if (change.path.endsWith(".md") || change.claimed_kind === "markdown" || change.claimed_kind === "docs") {
      reasons.push(`${change.path}: docs/policy content remains ${level}`);
    }
  }

  return { level, reasons };
}

function independenceOk(input: EffortEvalInput): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const verifierDigest = (input.verifier.digest ?? "").trim();
  const verifierIdentity = input.verifier.identity.trim();
  const executorIdentity = input.executor.identity.trim();
  const differentModel =
    Boolean(input.verifier.model && input.executor.model && input.verifier.model !== input.executor.model) ||
    Boolean(
      input.verifier.provider &&
        input.executor.provider &&
        input.verifier.provider !== input.executor.provider
    );

  if (!verifierIdentity || verifierIdentity === executorIdentity || input.verifier.same_as_executor) {
    reasons.push("verifier identity is not independent of the executor");
  }
  if (!input.verifier.independent) {
    reasons.push("claimed independence is missing");
  }
  if (verifierDigest.length < 7) {
    reasons.push("verifier digest missing");
  }
  if (differentModel && reasons.length > 0) {
    reasons.push("different model or provider alone is insufficient independence");
  }

  return { ok: reasons.length < 1, reasons };
}

export function evaluateEffortPolicy(input: EffortEvalInput): EffortVerdict {
  const rationale: string[] = [`policy ${EFFORT_POLICY_VERSION}`];
  let level: EffortLevel = "LIGHT";

  if (input.policy_version !== EFFORT_POLICY_VERSION) {
    level = "HIGH";
    rationale.push("unknown policy version escalates");
  }
  if (input.changes.length < 1) {
    level = maxLevel(level, "HIGH");
    rationale.push("empty change set escalates");
  }

  for (const change of input.changes) {
    const classified = classifyChange(change);
    level = maxLevel(level, classified.level);
    rationale.push(...classified.reasons);
  }

  if (input.changes.length > 1) {
    rationale.push(`mixed change uses maximum required depth ${level}`);
  }

  if (input.environment === "production" && (level === "HIGH" || level === "CRITICAL")) {
    rationale.push("production environment keeps required CI and reviews");
  }

  if (input.incident_history?.open_critical) {
    level = escalate(level);
    rationale.push(`open critical incident escalates depth to ${level}`);
  }

  const independence = independenceOk(input);
  rationale.push(...independence.reasons);
  rationale.push("required CI and reviews remain in force");

  const independentRequired = level === "HIGH" || level === "CRITICAL";
  return {
    policy_version: EFFORT_POLICY_VERSION,
    level,
    rationale: unique(rationale),
    required_ci: true,
    required_reviews: true,
    independent_verifier_required: independentRequired,
    independence_ok: independence.ok,
    advisory: true,
  };
}

export function evaluateEffortAgainstEvidence(
  effort: EffortVerdict,
  evidence: { status: EffortEvidenceStatus }
): EffortEvidenceVerdict {
  const blocking: string[] = [];
  if (evidence.status !== "PASS") {
    blocking.push(`evidence ${evidence.status} cannot receive advisory PASS`);
  }
  if (effort.independent_verifier_required && !effort.independence_ok) {
    blocking.push("required independent verifier is missing");
  }
  if (!effort.required_ci || !effort.required_reviews) {
    blocking.push("required CI and reviews cannot be skipped");
  }
  return {
    may_receive_advisory_pass: blocking.length < 1,
    merge_authorized: false,
    reasons: ["advisory effort verdict cannot authorize merge", ...blocking],
  };
}
