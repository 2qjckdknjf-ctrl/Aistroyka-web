/**
 * Opaque secret binding (ROMA-1202-02 / ROMA-EGRESS-001).
 *
 * References never carry secret values. A trusted broker would substitute the
 * real credential only after re-checking this binding. Synthetic fixtures only.
 */

export type SecretBindingDestination = {
  scheme: string;
  host: string;
  port?: number | null;
  /** Path prefix that must match the start of the request path. */
  pathPrefix?: string | null;
};

export type OpaqueSecretReference = {
  /** Opaque id — never a credential value. */
  referenceId: string;
  tenantId: string;
  projectId?: string | null;
  principalId: string;
  toolId: string;
  /** Kit / adapter content digest that was approved with this reference. */
  kitDigest: string;
  destination: SecretBindingDestination;
  policyRevision: string;
  /** Unix ms expiry; past or missing ⇒ deny. */
  expiresAtMs: number;
};

export type SecretSubstitutionRequest = {
  reference: OpaqueSecretReference;
  /** Claimed tool identity at call time. */
  toolId: string;
  kitDigest: string;
  destination: SecretBindingDestination;
  policyRevision: string;
  /** Synthetic canary id for audit (never a live secret). */
  canaryId?: string | null;
  nowMs?: number;
};

export type SecretSubstitutionDecision = {
  decision: "allow" | "deny";
  rule_hits: string[];
  /** Echoed for receipts; never a secret value. */
  reference_id: string | null;
  canary_id: string | null;
};

function normalizeHost(host: string): string {
  return host.trim().toLowerCase();
}

function normalizePath(path: string | null | undefined): string {
  if (!path) return "/";
  const trimmed = path.trim();
  if (!trimmed) return "/";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function destinationsMatch(
  approved: SecretBindingDestination,
  actual: SecretBindingDestination
): boolean {
  if (approved.scheme.trim().toLowerCase() !== actual.scheme.trim().toLowerCase()) {
    return false;
  }
  if (normalizeHost(approved.host) !== normalizeHost(actual.host)) {
    return false;
  }
  const approvedPort = approved.port ?? null;
  const actualPort = actual.port ?? null;
  if (approvedPort !== actualPort) {
    return false;
  }
  const prefix = normalizePath(approved.pathPrefix ?? "/");
  const path = normalizePath(actual.pathPrefix ?? "/");
  return path === prefix || path.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`) || path.startsWith(prefix);
}

/**
 * Decide whether a trusted broker may substitute a credential for this call.
 * Fail closed on any identity / digest / destination / policy / expiry mismatch.
 */
export function evaluateSecretSubstitution(
  request: SecretSubstitutionRequest
): SecretSubstitutionDecision {
  const rule_hits: string[] = [];
  const ref = request.reference;
  const canary =
    typeof request.canaryId === "string" && request.canaryId.trim()
      ? request.canaryId.trim()
      : null;
  const referenceId =
    typeof ref?.referenceId === "string" && ref.referenceId.trim()
      ? ref.referenceId.trim()
      : null;

  if (
    !ref ||
    !referenceId ||
    !ref.tenantId?.trim() ||
    !ref.principalId?.trim() ||
    !ref.toolId?.trim() ||
    !ref.kitDigest?.trim() ||
    !ref.policyRevision?.trim() ||
    !ref.destination?.scheme?.trim() ||
    !ref.destination?.host?.trim() ||
    typeof ref.expiresAtMs !== "number" ||
    !Number.isFinite(ref.expiresAtMs)
  ) {
    return {
      decision: "deny",
      rule_hits: ["binding_incomplete"],
      reference_id: referenceId,
      canary_id: canary,
    };
  }

  const now = typeof request.nowMs === "number" && Number.isFinite(request.nowMs)
    ? request.nowMs
    : Date.now();
  if (now >= ref.expiresAtMs) {
    rule_hits.push("binding_expired");
    return { decision: "deny", rule_hits, reference_id: referenceId, canary_id: canary };
  }

  if (request.toolId.trim() !== ref.toolId.trim()) {
    rule_hits.push("tool_mismatch");
    return { decision: "deny", rule_hits, reference_id: referenceId, canary_id: canary };
  }

  if (request.kitDigest.trim() !== ref.kitDigest.trim()) {
    rule_hits.push("kit_digest_mismatch");
    return { decision: "deny", rule_hits, reference_id: referenceId, canary_id: canary };
  }

  if (request.policyRevision.trim() !== ref.policyRevision.trim()) {
    rule_hits.push("policy_revision_mismatch");
    return { decision: "deny", rule_hits, reference_id: referenceId, canary_id: canary };
  }

  if (!destinationsMatch(ref.destination, request.destination)) {
    rule_hits.push("destination_mismatch");
    return { decision: "deny", rule_hits, reference_id: referenceId, canary_id: canary };
  }

  // Reject alternate schemes that look like redirect/bypass attempts.
  const scheme = request.destination.scheme.trim().toLowerCase();
  if (scheme !== "https" && scheme !== "wss") {
    rule_hits.push("forbidden_scheme");
    return { decision: "deny", rule_hits, reference_id: referenceId, canary_id: canary };
  }

  rule_hits.push("secret_binding_allow");
  return {
    decision: "allow",
    rule_hits,
    reference_id: referenceId,
    canary_id: canary,
  };
}
