export const CAPABILITY_ADMISSION_VERSION = "cap_v1";

export type CapabilityReviewStatus = "approved" | "unreviewed" | "quarantined";
export type CapabilityAdvisoryStatus = "none" | "open" | "unknown";
export type CapabilityAdmissionDecision = "DENY" | "QUARANTINE" | "ADVISORY_OK";

export type CapabilityPermissions = {
  network: string[];
  secrets: string[];
};

export type CapabilityAdmissionRequest = {
  schema_version: string;
  capability_id: string;
  publisher: string;
  source: string;
  revision: string;
  content_digest: string;
  schema_digest: string;
  effects: string[];
  license: string;
  advisory_status: CapabilityAdvisoryStatus;
  install_script: boolean;
  pinned: boolean;
  requested_permissions: CapabilityPermissions;
  approved_permissions: CapabilityPermissions;
  review_status: CapabilityReviewStatus;
  trusted_publishers: string[];
  previous_content_digest: string;
  previous_schema_digest: string;
  upgrade: boolean;
  revalidated: boolean;
  tool_schema_changed: boolean;
  untrusted_document_instructions: boolean;
  malicious_fixture: boolean;
  vendor_firewall_only: boolean;
  github_ci_present: boolean;
};

export type CapabilityAdmissionVerdict = {
  decision: CapabilityAdmissionDecision;
  install: false;
  execute: false;
  extra_permissions_granted: false;
  advisory: true;
  reasons: string[];
};

const REVIEW_STATUSES = new Set<CapabilityReviewStatus>(["approved", "unreviewed", "quarantined"]);
const ADVISORY_STATUSES = new Set<CapabilityAdvisoryStatus>(["none", "open", "unknown"]);
const DIGEST = /^sha256:[A-Za-z0-9._:-]{8,}$/;

const STRING_KEYS = [
  "capability_id",
  "publisher",
  "source",
  "revision",
  "content_digest",
  "schema_digest",
  "license",
  "previous_content_digest",
  "previous_schema_digest",
] as const;

const BOOLEAN_KEYS = [
  "install_script",
  "pinned",
  "upgrade",
  "revalidated",
  "tool_schema_changed",
  "untrusted_document_instructions",
  "malicious_fixture",
  "vendor_firewall_only",
  "github_ci_present",
] as const;

function deny(reasons: string[]): CapabilityAdmissionVerdict {
  return {
    decision: "DENY",
    install: false,
    execute: false,
    extra_permissions_granted: false,
    advisory: true,
    reasons,
  };
}

function quarantine(reasons: string[]): CapabilityAdmissionVerdict {
  return {
    decision: "QUARANTINE",
    install: false,
    execute: false,
    extra_permissions_granted: false,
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

function parsePermissions(value: unknown, label: string): CapabilityPermissions | { error: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: `${label} required` };
  }
  const obj = value as Record<string, unknown>;
  const network = asStringArray(obj.network);
  const secrets = asStringArray(obj.secrets);
  if (!network || !secrets) return { error: `${label} network/secrets required` };
  return { network, secrets };
}

export function parseCapabilityAdmissionRequest(
  raw: unknown
): { request: CapabilityAdmissionRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== CAPABILITY_ADMISSION_VERSION) {
    return { error: "schema_version must be cap_v1" };
  }
  for (const key of STRING_KEYS) {
    if (typeof obj[key] !== "string") return { error: `${key} required` };
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (!REVIEW_STATUSES.has(obj.review_status as CapabilityReviewStatus)) {
    return { error: "review_status invalid" };
  }
  if (!ADVISORY_STATUSES.has(obj.advisory_status as CapabilityAdvisoryStatus)) {
    return { error: "advisory_status invalid" };
  }
  const effects = asStringArray(obj.effects);
  const trusted = asStringArray(obj.trusted_publishers);
  if (!effects) return { error: "effects required" };
  if (!trusted) return { error: "trusted_publishers required" };
  const requested = parsePermissions(obj.requested_permissions, "requested_permissions");
  if ("error" in requested) return requested;
  const approved = parsePermissions(obj.approved_permissions, "approved_permissions");
  if ("error" in approved) return approved;
  return {
    request: {
      schema_version: CAPABILITY_ADMISSION_VERSION,
      capability_id: String(obj.capability_id).trim(),
      publisher: String(obj.publisher).trim(),
      source: String(obj.source).trim(),
      revision: String(obj.revision).trim(),
      content_digest: String(obj.content_digest).trim(),
      schema_digest: String(obj.schema_digest).trim(),
      effects,
      license: String(obj.license).trim(),
      advisory_status: obj.advisory_status as CapabilityAdvisoryStatus,
      install_script: obj.install_script as boolean,
      pinned: obj.pinned as boolean,
      requested_permissions: requested,
      approved_permissions: approved,
      review_status: obj.review_status as CapabilityReviewStatus,
      trusted_publishers: trusted,
      previous_content_digest: String(obj.previous_content_digest).trim(),
      previous_schema_digest: String(obj.previous_schema_digest).trim(),
      upgrade: obj.upgrade as boolean,
      revalidated: obj.revalidated as boolean,
      tool_schema_changed: obj.tool_schema_changed as boolean,
      untrusted_document_instructions: obj.untrusted_document_instructions as boolean,
      malicious_fixture: obj.malicious_fixture as boolean,
      vendor_firewall_only: obj.vendor_firewall_only as boolean,
      github_ci_present: obj.github_ci_present as boolean,
    },
  };
}

function extraPermissions(requested: string[], approved: string[]): boolean {
  const allowed = new Set(approved);
  return requested.some((item) => !allowed.has(item));
}

export function evaluateCapabilityAdmission(
  request: CapabilityAdmissionRequest
): CapabilityAdmissionVerdict {
  if (request.schema_version !== CAPABILITY_ADMISSION_VERSION) {
    return deny(["unknown capability admission contract"]);
  }
  if (!request.capability_id || !request.source || !request.revision) {
    return deny(["capability identity incomplete"]);
  }
  if (!DIGEST.test(request.content_digest) || !DIGEST.test(request.schema_digest)) {
    return deny(["content and schema digests required"]);
  }
  if (!request.github_ci_present) {
    return deny(["existing GitHub/CI checks remain required"]);
  }
  if (request.vendor_firewall_only) {
    return deny(["vendor firewall is not a sole admission gate"]);
  }
  if (
    extraPermissions(request.requested_permissions.network, request.approved_permissions.network) ||
    extraPermissions(request.requested_permissions.secrets, request.approved_permissions.secrets)
  ) {
    return deny(["approved digest cannot gain extra network or secret permissions"]);
  }

  if (!request.pinned) return quarantine(["unpinned package"]);
  if (request.malicious_fixture) return quarantine(["malicious package fixture"]);
  if (request.tool_schema_changed) return quarantine(["changed tool schema"]);
  if (request.untrusted_document_instructions) {
    return quarantine(["untrusted document instructions"]);
  }
  if (!request.trusted_publishers.includes(request.publisher)) {
    return quarantine(["digest without trusted publisher provenance"]);
  }
  if (!request.license || request.license === "unknown") {
    return quarantine(["unknown license"]);
  }
  if (request.advisory_status !== "none") {
    return quarantine(["advisory status is not clear"]);
  }
  if (request.install_script && request.review_status !== "approved") {
    return quarantine(["install script requires explicit review"]);
  }
  if (request.review_status !== "approved") {
    return deny(["new or changed capability defaults to deny"]);
  }
  if (request.upgrade) {
    const digestChanged =
      request.content_digest !== request.previous_content_digest ||
      request.schema_digest !== request.previous_schema_digest;
    if (digestChanged && !request.revalidated) {
      return quarantine(["upgrade invalidates prior approval until revalidated"]);
    }
  }

  return {
    decision: "ADVISORY_OK",
    install: false,
    execute: false,
    extra_permissions_granted: false,
    advisory: true,
    reasons: ["advisory capability contract matched; install and execution remain denied"],
  };
}
