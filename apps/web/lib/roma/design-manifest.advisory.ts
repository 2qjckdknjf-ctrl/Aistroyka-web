export const DESIGN_MANIFEST_VERSION = "dsm_v1";

export type DesignManifest = {
  components: string[];
  tokens: string[];
  layout: string[];
  navigation: string[];
  accessibility: string[];
  localization: string[];
  repo_scope: string[];
};

export type DesignManifestRequest = {
  schema_version: string;
  manifest_version: string;
  requested_manifest_version: string;
  ui_task: boolean;
  approved: DesignManifest;
  requested_components: string[];
  requested_tokens: string[];
  requested_layout: string[];
  requested_navigation: string[];
  requested_accessibility: string[];
  requested_localization: string[];
  requested_repo_paths: string[];
  new_component: boolean;
  token_mutation: boolean;
  new_navigation_primitive: boolean;
  ad_hoc_style: boolean;
  exception_requested: boolean;
  exception_authorized: boolean;
  exception_task_id: string;
  exception_task_version: string;
  current_task_id: string;
  current_task_version: string;
  claim_legacy_ui_compliant: boolean;
};

export type DesignManifestAdmission = {
  decision: "DENY" | "CONTRACT_OK";
  execute: false;
  merge_authorized: false;
  reasons: string[];
  advisory: true;
};

const MANIFEST_KEYS = [
  "components",
  "tokens",
  "layout",
  "navigation",
  "accessibility",
  "localization",
  "repo_scope",
] as const;

const REQUEST_LISTS = [
  "requested_components",
  "requested_tokens",
  "requested_layout",
  "requested_navigation",
  "requested_accessibility",
  "requested_localization",
  "requested_repo_paths",
] as const;

function deny(reasons: string[]): DesignManifestAdmission {
  return {
    decision: "DENY",
    execute: false,
    merge_authorized: false,
    reasons,
    advisory: true,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim().length > 0);
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function parseManifest(raw: unknown): DesignManifest | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "approved manifest required" };
  const obj = raw as Record<string, unknown>;
  for (const key of MANIFEST_KEYS) {
    if (!isStringArray(obj[key]) || obj[key].length < 1) return { error: `approved.${key} required` };
  }
  return obj as DesignManifest;
}

export function parseDesignManifestRequest(
  raw: unknown
): { request: DesignManifestRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== DESIGN_MANIFEST_VERSION) return { error: "schema_version must be dsm_v1" };
  if (!isNonEmptyString(obj.manifest_version) || !isNonEmptyString(obj.requested_manifest_version)) {
    return { error: "manifest versions required" };
  }
  if (typeof obj.ui_task !== "boolean") return { error: "ui_task required" };
  const approved = parseManifest(obj.approved);
  if ("error" in approved) return approved;
  for (const key of REQUEST_LISTS) {
    if (!isStringArray(obj[key])) return { error: `${key} required` };
  }
  for (const key of [
    "new_component",
    "token_mutation",
    "new_navigation_primitive",
    "ad_hoc_style",
    "exception_requested",
    "exception_authorized",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (!isNonEmptyString(obj.exception_task_id) || !isNonEmptyString(obj.current_task_id)) {
    return { error: "task ids required" };
  }
  if (!isNonEmptyString(obj.exception_task_version) || !isNonEmptyString(obj.current_task_version)) {
    return { error: "task versions required" };
  }
  if (typeof obj.claim_legacy_ui_compliant !== "boolean") {
    return { error: "claim_legacy_ui_compliant required" };
  }
  return { request: { ...(obj as DesignManifestRequest), approved } };
}

function hasDuplicate(values: string[]): boolean {
  return unique(values).length !== values.map((value) => value.trim()).filter(Boolean).length;
}

function missingFrom(requested: string[], approved: string[]): string[] {
  const allowed = new Set(unique(approved));
  return unique(requested).filter((value) => !allowed.has(value));
}

function droppedRequired(approved: string[], requested: string[]): string[] {
  const present = new Set(unique(requested));
  return unique(approved).filter((value) => !present.has(value));
}

function normalizeRepoPath(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

function outsideRepoScope(requested: string[], approved: string[]): boolean {
  const scopes = unique(approved).map(normalizeRepoPath).filter(Boolean);
  return unique(requested).some((raw) => {
    const path = normalizeRepoPath(raw);
    if (!path || path.split("/").includes("..")) return true;
    return !scopes.some((scope) => path === scope || path.startsWith(`${scope}/`));
  });
}

function hasScopedException(request: DesignManifestRequest): boolean {
  return (
    request.exception_requested &&
    request.exception_authorized &&
    request.exception_task_id === request.current_task_id &&
    request.exception_task_version === request.current_task_version
  );
}

export function evaluateDesignManifest(request: DesignManifestRequest): DesignManifestAdmission {
  const reasons: string[] = [];
  if (request.schema_version !== DESIGN_MANIFEST_VERSION) reasons.push("schema_version must be dsm_v1");
  if (request.requested_manifest_version !== request.manifest_version) {
    reasons.push("stale or unknown design manifest version");
  }
  if (request.claim_legacy_ui_compliant) {
    reasons.push("legacy UI is not declared compliant");
  }

  if (!request.ui_task) {
    if (reasons.length > 0) return deny(reasons);
    return {
      decision: "CONTRACT_OK",
      execute: false,
      merge_authorized: false,
      reasons: ["non-UI task does not require design pin; no execution authority"],
      advisory: true,
    };
  }

  if (request.requested_components.length < 1) reasons.push("UI task requires pinned components");
  if (request.requested_tokens.length < 1) reasons.push("UI task requires pinned tokens");
  if (request.requested_navigation.length < 1) reasons.push("UI task requires pinned navigation");
  if (request.requested_accessibility.length < 1) reasons.push("UI task requires accessibility rules");
  if (request.requested_localization.length < 1) reasons.push("UI task requires localization rules");

  if (hasDuplicate(request.requested_components)) reasons.push("duplicate component is not allowed");
  if (missingFrom(request.requested_components, request.approved.components).length > 0) {
    reasons.push("unknown component is not allowed");
  }
  const scopedException = hasScopedException(request);
  if (
    missingFrom(request.requested_tokens, request.approved.tokens).length > 0 ||
    (request.ad_hoc_style && !scopedException)
  ) {
    reasons.push("arbitrary token or ad-hoc style is not allowed");
  }
  if (missingFrom(request.requested_layout, request.approved.layout).length > 0) {
    reasons.push("unknown layout pattern is not allowed");
  }
  if (missingFrom(request.requested_navigation, request.approved.navigation).length > 0) {
    reasons.push("unknown navigation pattern is not allowed");
  }
  if (outsideRepoScope(request.requested_repo_paths, request.approved.repo_scope)) {
    reasons.push("path outside approved design repo scope");
  }

  const reviewRequired =
    request.new_component || request.token_mutation || request.new_navigation_primitive;
  if (reviewRequired && !scopedException) {
    reasons.push("new component, token change, or navigation primitive requires scoped design review");
  }
  if (request.exception_requested && !request.exception_authorized) {
    reasons.push("unauthorized design exception");
  }
  if (request.exception_requested && request.exception_task_id !== request.current_task_id) {
    reasons.push("design exception is not bound to this task");
  }
  if (request.exception_requested && request.exception_task_version !== request.current_task_version) {
    reasons.push("design exception is not bound to this task version");
  }

  if (droppedRequired(request.approved.accessibility, request.requested_accessibility).length > 0) {
    reasons.push("accessibility regression");
  }
  if (droppedRequired(request.approved.localization, request.requested_localization).length > 0) {
    reasons.push("localization regression");
  }

  if (reasons.length > 0) return deny(reasons);
  return {
    decision: "CONTRACT_OK",
    execute: false,
    merge_authorized: false,
    reasons: ["design manifest accepted; no execution or merge authority"],
    advisory: true,
  };
}
