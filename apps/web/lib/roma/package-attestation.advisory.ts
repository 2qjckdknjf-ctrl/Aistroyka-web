import { createHash } from "node:crypto";

export const PACKAGE_ATTESTATION_VERSION = "att_v1";

export type PackageAttestation = {
  schema_version: "att_v1";
  package_digest: string;
  test_suite_sha: string;
  evidence_sha: string;
  policy_version: string;
  model_version: string;
  runtime_version: string;
  evaluator_identity: string;
  signer_id: string;
  signature: string;
  scope: string;
  issued_at_ms: number;
  expires_at_ms: number;
  evidence_issued_at_ms: number;
  revoked: boolean;
  claimed_future_safety: boolean;
};

export type PackageAttestationContext = {
  expected_package_digest: string;
  approved_scope: string;
  trusted_signers: string[];
  now_ms: number;
  evidence_max_age_ms: number;
};

export type PackageAttestationVerdict = {
  decision: "DENY" | "CONTRACT_OK";
  execute: false;
  merge_authorized: false;
  reasons: string[];
  advisory: true;
};

const REQUIRED = [
  "schema_version",
  "package_digest",
  "test_suite_sha",
  "evidence_sha",
  "policy_version",
  "model_version",
  "runtime_version",
  "evaluator_identity",
  "signer_id",
  "signature",
  "scope",
  "issued_at_ms",
  "expires_at_ms",
  "evidence_issued_at_ms",
  "revoked",
  "claimed_future_safety",
] as const;

const DIGEST = /^sha256:[A-Za-z0-9._:-]{7,}$/;

function deny(reasons: string[]): PackageAttestationVerdict {
  return {
    decision: "DENY",
    execute: false,
    merge_authorized: false,
    reasons,
    advisory: true,
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function isDigest(value: string): boolean {
  return DIGEST.test(value);
}

export function computeAttestationSignature(attestation: PackageAttestation): string {
  const canonical = {
    package_digest: attestation.package_digest,
    test_suite_sha: attestation.test_suite_sha,
    evidence_sha: attestation.evidence_sha,
    policy_version: attestation.policy_version,
    model_version: attestation.model_version,
    runtime_version: attestation.runtime_version,
    evaluator_identity: attestation.evaluator_identity,
    signer_id: attestation.signer_id,
    scope: attestation.scope,
    issued_at_ms: attestation.issued_at_ms,
    expires_at_ms: attestation.expires_at_ms,
    evidence_issued_at_ms: attestation.evidence_issued_at_ms,
    revoked: attestation.revoked,
  };
  return `sha256:${createHash("sha256").update(JSON.stringify(canonical)).digest("hex")}`;
}

export function parsePackageAttestation(
  raw: unknown
): { attestation: PackageAttestation } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "attestation must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of REQUIRED) {
    if (!(key in obj)) return { error: `missing ${key}` };
  }
  if (obj.schema_version !== PACKAGE_ATTESTATION_VERSION) {
    return { error: "schema_version must be att_v1" };
  }
  for (const key of [
    "package_digest",
    "test_suite_sha",
    "evidence_sha",
    "policy_version",
    "model_version",
    "runtime_version",
    "evaluator_identity",
    "signer_id",
    "signature",
    "scope",
  ] as const) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  for (const key of ["issued_at_ms", "expires_at_ms", "evidence_issued_at_ms"] as const) {
    if (typeof obj[key] !== "number" || !Number.isFinite(obj[key])) {
      return { error: `${key} required` };
    }
  }
  if (typeof obj.revoked !== "boolean") return { error: "revoked must be boolean" };
  if (typeof obj.claimed_future_safety !== "boolean") {
    return { error: "claimed_future_safety must be boolean" };
  }
  return { attestation: obj as PackageAttestation };
}

export function evaluatePackageAttestation(
  attestation: PackageAttestation,
  context: PackageAttestationContext
): PackageAttestationVerdict {
  const reasons: string[] = [];

  if (attestation.schema_version !== PACKAGE_ATTESTATION_VERSION) {
    reasons.push("unknown attestation schema version");
  }
  if (!context.trusted_signers.includes(attestation.signer_id)) {
    reasons.push("untrusted signer denies attestation");
  }
  if (!isDigest(attestation.package_digest) || !isDigest(attestation.test_suite_sha) || !isDigest(attestation.evidence_sha)) {
    reasons.push("package, test suite, and evidence digests required");
  }
  if (attestation.package_digest !== context.expected_package_digest) {
    reasons.push("package digest mismatch denies attestation");
  }
  if (attestation.scope !== context.approved_scope) {
    reasons.push("scope mismatch denies attestation");
  }
  if (attestation.revoked) {
    reasons.push("revoked attestation cannot authorize launch");
  }
  if (context.now_ms >= attestation.expires_at_ms || attestation.issued_at_ms > context.now_ms) {
    reasons.push("expired or not-yet-valid attestation denies launch");
  }
  if (
    context.now_ms - attestation.evidence_issued_at_ms > context.evidence_max_age_ms ||
    attestation.evidence_issued_at_ms > context.now_ms
  ) {
    reasons.push("stale or future evidence denies launch");
  }
  if (attestation.signature !== computeAttestationSignature(attestation)) {
    reasons.push("signature mismatch denies attestation");
  }
  if (attestation.claimed_future_safety) {
    reasons.push("signature proves provenance, not future action safety");
  }

  if (reasons.some((reason) => reason !== "signature proves provenance, not future action safety")) {
    return deny(unique(["advisory attestation cannot authorize execute or merge", ...reasons]));
  }

  return {
    decision: "CONTRACT_OK",
    execute: false,
    merge_authorized: false,
    reasons: unique([
      "advisory attestation matched; product authorization unchanged",
      "signature proves provenance, not future action safety",
      ...reasons,
    ]),
    advisory: true,
  };
}
