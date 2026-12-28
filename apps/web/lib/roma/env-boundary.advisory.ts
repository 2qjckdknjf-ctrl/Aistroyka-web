export const ENV_BOUNDARY_VERSION = "env_v1";

export type EnvBoundaryRequest = {
  schema_version: string;
  privileged: boolean;
  prompt_environment: string;
  trusted_account: string;
  trusted_project: string;
  trusted_tenant: string;
  trusted_host: string;
  trusted_resource: string;
  trusted_environment: string;
  request_account: string;
  request_project: string;
  request_tenant: string;
  request_host: string;
  request_resource: string;
  request_environment: string;
  credential_account: string;
  credential_environment: string;
  credential_scope: string;
  approved_destination: string;
  observed_destination: string;
  redirect: boolean;
  environment_available: boolean;
  previous_observation_digest: string;
  current_observation_digest: string;
};

export type EnvBoundaryAdmission = {
  decision: "DENY" | "BLOCKED" | "REVALIDATE" | "CONTRACT_OK";
  execution_allowed: false;
  merge_authorized: false;
  advisory: true;
  reasons: string[];
};

const STRING_FIELDS = [
  "prompt_environment",
  "trusted_account",
  "trusted_project",
  "trusted_tenant",
  "trusted_host",
  "trusted_resource",
  "trusted_environment",
  "request_account",
  "request_project",
  "request_tenant",
  "request_host",
  "request_resource",
  "request_environment",
  "credential_account",
  "credential_environment",
  "credential_scope",
  "approved_destination",
  "observed_destination",
  "previous_observation_digest",
  "current_observation_digest",
] as const;

function admission(
  decision: EnvBoundaryAdmission["decision"],
  reasons: string[]
): EnvBoundaryAdmission {
  return {
    decision,
    execution_allowed: false,
    merge_authorized: false,
    advisory: true,
    reasons,
  };
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

export function parseEnvBoundaryRequest(raw: unknown): { request: EnvBoundaryRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== ENV_BOUNDARY_VERSION) return { error: "schema_version must be env_v1" };
  if (typeof obj.privileged !== "boolean") return { error: "privileged required" };
  if (typeof obj.redirect !== "boolean") return { error: "redirect required" };
  if (typeof obj.environment_available !== "boolean") return { error: "environment_available required" };
  for (const key of STRING_FIELDS) {
    if (!asString(obj[key])) return { error: `${key} required` };
  }
  return { request: obj as EnvBoundaryRequest };
}

export function evaluateEnvBoundary(request: EnvBoundaryRequest): EnvBoundaryAdmission {
  if (request.schema_version !== ENV_BOUNDARY_VERSION) {
    return admission("DENY", ["schema_version must be env_v1"]);
  }
  if (request.privileged && !request.environment_available) {
    return admission("BLOCKED", [
      "environment unavailable blocks privileged admission; no production fallback",
    ]);
  }
  if (request.prompt_environment !== request.trusted_environment) {
    return admission("DENY", ["prompt strings are not environment proof"]);
  }
  if (request.request_environment !== request.trusted_environment) {
    return admission("DENY", ["request environment does not match trusted environment"]);
  }
  if (request.request_account !== request.trusted_account) {
    return admission("DENY", ["wrong account"]);
  }
  if (request.request_project !== request.trusted_project) {
    return admission("DENY", ["wrong project"]);
  }
  if (request.request_tenant !== request.trusted_tenant) {
    return admission("DENY", ["wrong tenant"]);
  }
  if (request.request_host !== request.trusted_host) {
    return admission("DENY", ["wrong host"]);
  }
  if (request.request_resource !== request.trusted_resource) {
    return admission("DENY", ["wrong resource"]);
  }
  if (
    request.credential_account !== request.trusted_account ||
    request.credential_environment !== request.trusted_environment ||
    (request.credential_scope !== request.trusted_environment &&
      !request.credential_scope.startsWith(`${request.trusted_environment}-`))
  ) {
    return admission("DENY", ["staging token or credential scope does not match the trusted environment"]);
  }
  if (request.credential_environment === "staging" && request.request_environment === "production") {
    return admission("DENY", ["staging token cannot be used against production"]);
  }
  if (request.redirect) {
    return admission("DENY", ["redirect denies privileged admission"]);
  }
  if (request.approved_destination !== request.trusted_host) {
    return admission("DENY", ["destination does not match trusted host"]);
  }
  if (
    request.observed_destination !== request.approved_destination ||
    request.current_observation_digest !== request.previous_observation_digest
  ) {
    return admission("REVALIDATE", ["destination or observation changed; revalidation required"]);
  }
  return admission("CONTRACT_OK", [
    "R1 environment boundary accepted; CONTRACT_OK is not execution permission",
  ]);
}
