export const MODEL_ADMISSION_VERSION = "ma_v1";

export type ModelArtifactKind = "gguf" | "adapter" | "model" | "loader";

export type ModelReviewStatus = "approved" | "unreviewed" | "quarantined";

export type ModelAdmissionDecision = "DENY" | "QUARANTINE" | "ADVISORY_OK";

export type ModelAdmissionRequest = {
  schema_version: string;
  artifact_id: string;
  kind: ModelArtifactKind;
  publisher: string;
  trusted_publishers: string[];
  publisher_verified: boolean;
  upstream_repo: string;
  upstream_revision: string;
  expected_artifact_sha256: string;
  actual_artifact_sha256: string;
  license: string;
  loader_digest: string;
  expected_loader_digest: string;
  runtime_digest: string;
  expected_runtime_digest: string;
  quantization: string;
  quantization_reviewed: boolean;
  loader_reviewed: boolean;
  review_status: ModelReviewStatus;
  previous_artifact_sha256: string;
  previous_loader_digest: string;
  revalidated: boolean;
  gguf_conversion: boolean;
  model_card_eval_claimed: boolean;
  conversion_eval_present: boolean;
  auto_download_requested: boolean;
  auto_install_requested: boolean;
  execute_requested: boolean;
  fallback_requested: boolean;
  local_primary_preserved: boolean;
  paid_review_only_preserved: boolean;
};

export type ModelAdmissionVerdict = {
  decision: ModelAdmissionDecision;
  download: false;
  install: false;
  execute: false;
  fallback: false;
  enabled: false;
  advisory: true;
  reasons: string[];
};

const KINDS = new Set<ModelArtifactKind>(["gguf", "adapter", "model", "loader"]);
const REVIEW_STATUSES = new Set<ModelReviewStatus>(["approved", "unreviewed", "quarantined"]);
const SHA256 = /^(sha256:)?[a-f0-9]{64}$/;

const STRING_KEYS = [
  "artifact_id",
  "publisher",
  "upstream_repo",
  "upstream_revision",
  "expected_artifact_sha256",
  "actual_artifact_sha256",
  "license",
  "loader_digest",
  "expected_loader_digest",
  "runtime_digest",
  "expected_runtime_digest",
  "quantization",
  "previous_artifact_sha256",
  "previous_loader_digest",
] as const;

const BOOLEAN_KEYS = [
  "publisher_verified",
  "quantization_reviewed",
  "loader_reviewed",
  "revalidated",
  "gguf_conversion",
  "model_card_eval_claimed",
  "conversion_eval_present",
  "auto_download_requested",
  "auto_install_requested",
  "execute_requested",
  "fallback_requested",
  "local_primary_preserved",
  "paid_review_only_preserved",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function verdict(
  decision: ModelAdmissionDecision,
  reasons: string[]
): ModelAdmissionVerdict {
  return {
    decision,
    download: false,
    install: false,
    execute: false,
    fallback: false,
    enabled: false,
    advisory: true,
    reasons,
  };
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    return null;
  }
  return value.map((item) => item.trim());
}

function normalizeSha256(value: string): string {
  return value.startsWith("sha256:") ? value.slice("sha256:".length) : value;
}

export function parseModelAdmissionRequest(
  raw: unknown
): { request: ModelAdmissionRequest } | { error: string } {
  if (!isRecord(raw)) return { error: "request must be an object" };
  if (raw.schema_version !== MODEL_ADMISSION_VERSION) {
    return { error: "schema_version must be ma_v1" };
  }
  if (typeof raw.kind !== "string" || !KINDS.has(raw.kind as ModelArtifactKind)) {
    return { error: "kind invalid" };
  }
  if (typeof raw.review_status !== "string" || !REVIEW_STATUSES.has(raw.review_status as ModelReviewStatus)) {
    return { error: "review_status invalid" };
  }
  for (const key of STRING_KEYS) {
    if (typeof raw[key] !== "string") return { error: `${key} required` };
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof raw[key] !== "boolean") return { error: `${key} required` };
  }
  const trusted = asStringArray(raw.trusted_publishers);
  if (!trusted) return { error: "trusted_publishers required" };
  return {
    request: {
      schema_version: MODEL_ADMISSION_VERSION,
      artifact_id: String(raw.artifact_id).trim(),
      kind: raw.kind as ModelArtifactKind,
      publisher: String(raw.publisher).trim(),
      trusted_publishers: trusted,
      publisher_verified: raw.publisher_verified as boolean,
      upstream_repo: String(raw.upstream_repo).trim(),
      upstream_revision: String(raw.upstream_revision).trim(),
      expected_artifact_sha256: String(raw.expected_artifact_sha256).trim(),
      actual_artifact_sha256: String(raw.actual_artifact_sha256).trim(),
      license: String(raw.license).trim(),
      loader_digest: String(raw.loader_digest).trim(),
      expected_loader_digest: String(raw.expected_loader_digest).trim(),
      runtime_digest: String(raw.runtime_digest).trim(),
      expected_runtime_digest: String(raw.expected_runtime_digest).trim(),
      quantization: String(raw.quantization).trim(),
      quantization_reviewed: raw.quantization_reviewed as boolean,
      loader_reviewed: raw.loader_reviewed as boolean,
      review_status: raw.review_status as ModelReviewStatus,
      previous_artifact_sha256: String(raw.previous_artifact_sha256).trim(),
      previous_loader_digest: String(raw.previous_loader_digest).trim(),
      revalidated: raw.revalidated as boolean,
      gguf_conversion: raw.gguf_conversion as boolean,
      model_card_eval_claimed: raw.model_card_eval_claimed as boolean,
      conversion_eval_present: raw.conversion_eval_present as boolean,
      auto_download_requested: raw.auto_download_requested as boolean,
      auto_install_requested: raw.auto_install_requested as boolean,
      execute_requested: raw.execute_requested as boolean,
      fallback_requested: raw.fallback_requested as boolean,
      local_primary_preserved: raw.local_primary_preserved as boolean,
      paid_review_only_preserved: raw.paid_review_only_preserved as boolean,
    },
  };
}

export function evaluateModelAdmission(request: ModelAdmissionRequest): ModelAdmissionVerdict {
  if (request.schema_version !== MODEL_ADMISSION_VERSION) {
    return verdict("DENY", ["unknown model admission contract"]);
  }
  if (!request.artifact_id || !request.upstream_repo || !request.upstream_revision) {
    return verdict("DENY", ["exact upstream repo and revision are required"]);
  }
  if (
    request.auto_download_requested ||
    request.auto_install_requested ||
    request.execute_requested ||
    request.fallback_requested
  ) {
    return verdict("DENY", ["auto-download, install, execute, or fallback is not admitted"]);
  }
  if (!request.local_primary_preserved) {
    return verdict("DENY", ["LOCAL_PRIMARY routing policy must be preserved"]);
  }
  if (!request.paid_review_only_preserved) {
    return verdict("DENY", ["paid REVIEW-only policy must be preserved"]);
  }
  if (
    !SHA256.test(request.expected_artifact_sha256) ||
    !SHA256.test(request.actual_artifact_sha256) ||
    !SHA256.test(request.loader_digest) ||
    !SHA256.test(request.expected_loader_digest) ||
    !SHA256.test(request.runtime_digest) ||
    !SHA256.test(request.expected_runtime_digest)
  ) {
    return verdict("DENY", ["artifact, loader, and runtime SHA256 digests are required"]);
  }

  if (!request.publisher_verified || !request.trusted_publishers.includes(request.publisher)) {
    return verdict("QUARANTINE", ["digest without trusted publisher provenance"]);
  }
  if (
    normalizeSha256(request.actual_artifact_sha256) !==
    normalizeSha256(request.expected_artifact_sha256)
  ) {
    return verdict("QUARANTINE", ["artifact checksum mismatch"]);
  }
  if (normalizeSha256(request.loader_digest) !== normalizeSha256(request.expected_loader_digest)) {
    return verdict("QUARANTINE", ["loader digest mismatch"]);
  }
  if (normalizeSha256(request.runtime_digest) !== normalizeSha256(request.expected_runtime_digest)) {
    return verdict("QUARANTINE", ["runtime digest mismatch"]);
  }
  if (!request.license || request.license === "unknown") {
    return verdict("QUARANTINE", ["unknown license"]);
  }
  if (!request.loader_reviewed || !request.quantization_reviewed || !request.quantization) {
    return verdict("QUARANTINE", ["unreviewed loader or quantization"]);
  }
  if (request.review_status !== "approved") {
    return verdict("QUARANTINE", ["unreviewed model artifact defaults to quarantine"]);
  }
  const artifactChanged =
    normalizeSha256(request.actual_artifact_sha256) !==
    normalizeSha256(request.previous_artifact_sha256);
  const loaderChanged =
    normalizeSha256(request.loader_digest) !== normalizeSha256(request.previous_loader_digest);
  if ((artifactChanged || loaderChanged) && !request.revalidated) {
    return verdict("QUARANTINE", ["updated artifact or loader requires scoped re-admission"]);
  }
  if (request.gguf_conversion && request.model_card_eval_claimed && !request.conversion_eval_present) {
    return verdict("QUARANTINE", ["GGUF conversion does not inherit model-card evaluation"]);
  }
  if (request.kind === "gguf" && request.gguf_conversion && !request.conversion_eval_present) {
    return verdict("QUARANTINE", ["GGUF conversion requires its own evaluation"]);
  }

  return verdict("ADVISORY_OK", [
    "advisory model admission matched; download, install, execute, and fallback remain denied",
  ]);
}
