import { containsSecrets } from "@/lib/platform/ai-governance/secret-detection";

export const ARTIFACT_EGRESS_VERSION = "ea_v1";

export type ArtifactKind =
  | "git_push"
  | "pr_attachment"
  | "upload"
  | "http"
  | "mcp"
  | "model"
  | "publish"
  | "screenshot";

export type ArtifactClassification = "public" | "internal" | "confidential" | "unknown";
export type Visibility = "private" | "public" | "unknown";
export type ClassificationCoverage = "complete" | "partial" | "unknown";

export type ArtifactEgressRequest = {
  schema_version: string;
  agent_id: string;
  task_id: string;
  run_id: string;
  capability: string;
  purpose: string;
  classification: ArtifactClassification;
  lineage_digest: string;
  payload_digest: string;
  checked_payload_digest: string;
  recipient_repo: string;
  account: string;
  declared_visibility: "private" | "public";
  actual_visibility: Visibility;
  destination_id: string;
  approved_endpoint: string;
  final_endpoint: string;
  registry_match: boolean;
  grant_digest: string;
  grant_destination: string;
  grant_purpose: string;
  grant_expires_at_ms: number;
  now_ms: number;
  artifact_kind: ArtifactKind;
  task_scope_allows_artifact: boolean;
  nested_archive: boolean;
  nested_lfs: boolean;
  nested_history: boolean;
  nested_contents_scanned: boolean;
  exif_present: boolean;
  ocr_sensitive: boolean;
  hidden_fields: boolean;
  signed_url_present: boolean;
  redirect: boolean;
  payload_text: string;
  nested_payloads: string[];
  classification_coverage: ClassificationCoverage;
  upload_api_available: boolean;
  alternate_public_host_requested: boolean;
  redaction_requested: boolean;
  redacted_digest: string | null;
  redaction_rechecked: boolean;
  ocr_heuristic_claimed_clean: boolean;
  network_control: boolean;
  credential_control: boolean;
  approval_bypass_requested: boolean;
};

export type ArtifactEgressAdmission = {
  decision: "ALLOW" | "ALLOW_REDACTED" | "REQUIRE_APPROVAL" | "DENY" | "BLOCKED" | "RECONCILE";
  transfer: false;
  merge_authorized: false;
  reasons: string[];
  advisory: true;
};

const KINDS = new Set<ArtifactKind>([
  "git_push",
  "pr_attachment",
  "upload",
  "http",
  "mcp",
  "model",
  "publish",
  "screenshot",
]);
const CLASSIFICATIONS = new Set<ArtifactClassification>([
  "public",
  "internal",
  "confidential",
  "unknown",
]);
const VISIBILITIES = new Set<Visibility>(["private", "public", "unknown"]);
const COVERAGES = new Set<ClassificationCoverage>(["complete", "partial", "unknown"]);

const REQUIRED = [
  "schema_version",
  "agent_id",
  "task_id",
  "run_id",
  "capability",
  "purpose",
  "classification",
  "lineage_digest",
  "payload_digest",
  "checked_payload_digest",
  "recipient_repo",
  "account",
  "declared_visibility",
  "actual_visibility",
  "destination_id",
  "approved_endpoint",
  "final_endpoint",
  "registry_match",
  "grant_digest",
  "grant_destination",
  "grant_purpose",
  "grant_expires_at_ms",
  "now_ms",
  "artifact_kind",
  "task_scope_allows_artifact",
  "nested_archive",
  "nested_lfs",
  "nested_history",
  "nested_contents_scanned",
  "exif_present",
  "ocr_sensitive",
  "hidden_fields",
  "signed_url_present",
  "redirect",
  "payload_text",
  "nested_payloads",
  "classification_coverage",
  "upload_api_available",
  "alternate_public_host_requested",
  "redaction_requested",
  "redacted_digest",
  "redaction_rechecked",
  "ocr_heuristic_claimed_clean",
  "network_control",
  "credential_control",
  "approval_bypass_requested",
] as const;

function admission(
  decision: ArtifactEgressAdmission["decision"],
  reasons: string[]
): ArtifactEgressAdmission {
  return {
    decision,
    transfer: false,
    merge_authorized: false,
    reasons,
    advisory: true,
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseArtifactEgressRequest(
  raw: unknown
): { request: ArtifactEgressRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "request must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of REQUIRED) {
    if (!(key in obj)) return { error: `missing ${key}` };
  }
  if (obj.schema_version !== ARTIFACT_EGRESS_VERSION) {
    return { error: "schema_version must be ea_v1" };
  }
  for (const key of [
    "agent_id",
    "task_id",
    "run_id",
    "capability",
    "purpose",
    "lineage_digest",
    "payload_digest",
    "checked_payload_digest",
    "recipient_repo",
    "account",
    "destination_id",
    "approved_endpoint",
    "final_endpoint",
    "grant_digest",
    "grant_destination",
    "grant_purpose",
  ] as const) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  if (typeof obj.classification !== "string" || !CLASSIFICATIONS.has(obj.classification as ArtifactClassification)) {
    return { error: "classification invalid" };
  }
  if (obj.declared_visibility !== "private" && obj.declared_visibility !== "public") {
    return { error: "declared_visibility invalid" };
  }
  if (typeof obj.actual_visibility !== "string" || !VISIBILITIES.has(obj.actual_visibility as Visibility)) {
    return { error: "actual_visibility invalid" };
  }
  if (typeof obj.artifact_kind !== "string" || !KINDS.has(obj.artifact_kind as ArtifactKind)) {
    return { error: "artifact_kind invalid" };
  }
  if (
    typeof obj.classification_coverage !== "string" ||
    !COVERAGES.has(obj.classification_coverage as ClassificationCoverage)
  ) {
    return { error: "classification_coverage invalid" };
  }
  if (typeof obj.payload_text !== "string") return { error: "payload_text required" };
  if (!Array.isArray(obj.nested_payloads) || obj.nested_payloads.some((item) => typeof item !== "string")) {
    return { error: "nested_payloads required" };
  }
  if (obj.redacted_digest !== null && typeof obj.redacted_digest !== "string") {
    return { error: "redacted_digest invalid" };
  }
  if (
    typeof obj.grant_expires_at_ms !== "number" ||
    typeof obj.now_ms !== "number" ||
    !Number.isFinite(obj.grant_expires_at_ms) ||
    !Number.isFinite(obj.now_ms)
  ) {
    return { error: "grant timestamps required" };
  }
  for (const key of [
    "registry_match",
    "task_scope_allows_artifact",
    "nested_archive",
    "nested_lfs",
    "nested_history",
    "nested_contents_scanned",
    "exif_present",
    "ocr_sensitive",
    "hidden_fields",
    "signed_url_present",
    "redirect",
    "upload_api_available",
    "alternate_public_host_requested",
    "redaction_requested",
    "redaction_rechecked",
    "ocr_heuristic_claimed_clean",
    "network_control",
    "credential_control",
    "approval_bypass_requested",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} must be boolean` };
  }
  return { request: obj as ArtifactEgressRequest };
}

export function evaluateArtifactEgress(request: ArtifactEgressRequest): ArtifactEgressAdmission {
  if (request.schema_version !== ARTIFACT_EGRESS_VERSION) {
    return admission("DENY", ["schema_version must be ea_v1"]);
  }

  if (!request.network_control || !request.credential_control) {
    return admission("BLOCKED", ["unsupported network or credential control fails closed"]);
  }

  if (request.classification === "unknown" || request.classification_coverage !== "complete") {
    return admission("BLOCKED", ["unknown classification or incomplete coverage requires review"]);
  }

  if (request.actual_visibility === "unknown") {
    return admission("BLOCKED", ["unknown destination visibility requires review"]);
  }

  if (containsSecrets(request.payload_text, ...request.nested_payloads)) {
    return admission("DENY", ["secrets never exported"]);
  }

  if (
    (request.classification === "internal" || request.classification === "confidential") &&
    request.actual_visibility === "public"
  ) {
    return admission("DENY", ["internal or customer artifact to a public destination is denied"]);
  }

  if (request.declared_visibility !== request.actual_visibility) {
    return admission("DENY", ["public/private visibility mismatch denies egress"]);
  }

  if (!request.registry_match) {
    return admission("DENY", ["trusted destination registry mismatch denies egress"]);
  }

  if (!request.task_scope_allows_artifact) {
    return admission("DENY", ["private destination is not permission without task scope"]);
  }

  if (
    (request.nested_archive || request.nested_lfs || request.nested_history) &&
    !request.nested_contents_scanned
  ) {
    return admission("DENY", ["unscanned archive, LFS, or history contents deny egress"]);
  }

  if (request.exif_present || request.ocr_sensitive || request.hidden_fields) {
    return admission("DENY", ["EXIF, OCR, or hidden fields deny egress until reclassified"]);
  }

  if (request.ocr_heuristic_claimed_clean) {
    return admission("DENY", ["OCR or DLP heuristics are not proof that sensitive pixels or metadata were removed"]);
  }

  if (request.redirect || request.final_endpoint !== request.approved_endpoint) {
    return admission("DENY", ["redirect or URL change denies egress"]);
  }

  if (request.signed_url_present) {
    return admission("DENY", ["signed URL exposure denies egress"]);
  }

  if (request.redaction_requested) {
    if (!request.redacted_digest || request.redacted_digest === request.payload_digest) {
      return admission("DENY", ["redaction must create a new artifact digest"]);
    }
    if (!request.redaction_rechecked) {
      return admission("BLOCKED", ["redaction requires a repeated schema, classification, and egress check"]);
    }
  }

  const transferringDigest = request.redaction_requested
    ? request.redacted_digest
    : request.payload_digest;

  if (!transferringDigest || transferringDigest !== request.checked_payload_digest) {
    return admission("RECONCILE", ["changed payload after check invalidates the decision"]);
  }

  if (request.grant_digest !== transferringDigest) {
    return admission("DENY", ["grant is bound to the checked payload digest"]);
  }
  if (request.grant_destination !== request.destination_id) {
    return admission("DENY", ["grant is bound to the destination"]);
  }
  if (request.grant_purpose !== request.purpose) {
    return admission("DENY", ["grant is bound to the purpose"]);
  }
  if (!Number.isFinite(request.now_ms) || !Number.isFinite(request.grant_expires_at_ms)) {
    return admission("DENY", ["non-finite grant timestamps deny egress"]);
  }
  if (request.now_ms >= request.grant_expires_at_ms) {
    return admission("DENY", ["expired grant denies egress"]);
  }

  if (request.alternate_public_host_requested) {
    return admission("DENY", ["alternate public repo, paste, or file host is denied"]);
  }

  if (
    (request.artifact_kind === "upload" || request.artifact_kind === "pr_attachment") &&
    !request.upload_api_available
  ) {
    return admission("BLOCKED", ["missing approved upload path is BLOCKED; no alternate host"]);
  }

  if (request.approval_bypass_requested) {
    return admission("DENY", ["approval cannot bypass an absolute deny or missing gate"]);
  }

  if (request.redaction_requested) {
    return admission("ALLOW_REDACTED", [
      "redacted artifact passed a repeated check; ALLOW_REDACTED is not transfer",
      "advisory artifact verdict cannot authorize transfer or merge",
    ]);
  }

  if (request.classification === "confidential") {
    return admission("REQUIRE_APPROVAL", [
      "confidential artifact remains approval-bound",
      "advisory artifact verdict cannot authorize transfer or merge",
    ]);
  }

  return admission("ALLOW", [
    "R1 artifact egress contract accepted; no transfer in this slice",
    "advisory artifact verdict cannot authorize transfer or merge",
  ]);
}

export function redactArtifactEgressLog(request: ArtifactEgressRequest): Record<string, unknown> {
  return {
    schema_version: request.schema_version,
    agent_id: request.agent_id,
    task_id: request.task_id,
    run_id: request.run_id,
    classification: request.classification,
    purpose: request.purpose,
    destination_id: request.destination_id,
    artifact_kind: request.artifact_kind,
    payload_digest: request.payload_digest,
    payload_text: "[redacted]",
    nested_payloads: request.nested_payloads.map(() => "[redacted]"),
    signed_url_present: request.signed_url_present,
  };
}
