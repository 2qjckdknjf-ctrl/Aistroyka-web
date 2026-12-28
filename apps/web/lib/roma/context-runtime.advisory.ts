export const CONTEXT_RUNTIME_VERSION = "ctx_rt_v1";

export type ContextAuthority = "code" | "policy" | "artifact" | "decision" | "lesson";

export type ContextSource = {
  source_id: string;
  authority: ContextAuthority;
  revision: string;
  source_time: string;
  acl_allowed: boolean;
  stale: boolean;
  revoked: boolean;
  deleted: boolean;
  fields: string[];
  payload_chars: number;
};

export type ContextRuntimeRequest = {
  schema_version: string;
  task_id: string;
  principal: string;
  tenant_id: string;
  allowed_fields: string[];
  requested_fields: string[];
  budget_chars: number;
  truncated: boolean;
  truncation_surfaced: boolean;
  current_code_sha: string;
  signed_policy_revision: string;
  candidate_lesson_overrides_code: boolean;
  candidate_lesson_overrides_policy: boolean;
  sources: ContextSource[];
};

export type ContextRuntimeVerdict = {
  decision: "CONTRACT_OK" | "DENY" | "INVALIDATE";
  execute: false;
  retrieve: false;
  merge_authorized: false;
  advisory: true;
  projected_fields: string[];
  reasons: string[];
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function verdict(
  decision: ContextRuntimeVerdict["decision"],
  reasons: string[],
  projectedFields: string[] = []
): ContextRuntimeVerdict {
  return {
    decision,
    execute: false,
    retrieve: false,
    merge_authorized: false,
    advisory: true,
    projected_fields: projectedFields,
    reasons,
  };
}

function parseAuthority(value: unknown): ContextAuthority | { error: string } {
  switch (value) {
    case "code":
    case "policy":
    case "artifact":
    case "decision":
    case "lesson":
      return value;
    default:
      return { error: "source.authority invalid" };
  }
}

function parseSource(raw: unknown): ContextSource | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "source invalid" };
  const obj = raw as Record<string, unknown>;
  if (!isNonEmptyString(obj.source_id)) return { error: "source.source_id required" };
  const authority = parseAuthority(obj.authority);
  if (typeof authority !== "string") return authority;
  if (!isNonEmptyString(obj.revision)) return { error: "source.revision required" };
  if (!isNonEmptyString(obj.source_time)) return { error: "source.source_time required" };
  if (
    typeof obj.acl_allowed !== "boolean" ||
    typeof obj.stale !== "boolean" ||
    typeof obj.revoked !== "boolean" ||
    typeof obj.deleted !== "boolean"
  ) {
    return { error: "source flags required" };
  }
  if (!Array.isArray(obj.fields) || obj.fields.some((field) => !isNonEmptyString(field))) {
    return { error: "source.fields required" };
  }
  if (typeof obj.payload_chars !== "number" || !Number.isInteger(obj.payload_chars) || obj.payload_chars < 0) {
    return { error: "source.payload_chars invalid" };
  }
  return {
    source_id: obj.source_id,
    authority,
    revision: obj.revision,
    source_time: obj.source_time,
    acl_allowed: obj.acl_allowed,
    stale: obj.stale,
    revoked: obj.revoked,
    deleted: obj.deleted,
    fields: unique(obj.fields),
    payload_chars: obj.payload_chars,
  };
}

export function parseContextRuntimeRequest(
  raw: unknown
): { request: ContextRuntimeRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== CONTEXT_RUNTIME_VERSION) return { error: "schema_version must be ctx_rt_v1" };
  for (const key of ["task_id", "principal", "tenant_id", "current_code_sha", "signed_policy_revision"] as const) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  if (!Array.isArray(obj.allowed_fields) || obj.allowed_fields.some((field) => !isNonEmptyString(field))) {
    return { error: "allowed_fields required" };
  }
  if (!Array.isArray(obj.requested_fields) || obj.requested_fields.some((field) => !isNonEmptyString(field))) {
    return { error: "requested_fields required" };
  }
  if (typeof obj.budget_chars !== "number" || !Number.isInteger(obj.budget_chars) || obj.budget_chars < 1) {
    return { error: "budget_chars invalid" };
  }
  if (
    typeof obj.truncated !== "boolean" ||
    typeof obj.truncation_surfaced !== "boolean" ||
    typeof obj.candidate_lesson_overrides_code !== "boolean" ||
    typeof obj.candidate_lesson_overrides_policy !== "boolean"
  ) {
    return { error: "context-runtime flags required" };
  }
  if (!Array.isArray(obj.sources) || obj.sources.length < 1) return { error: "sources required" };
  const sources: ContextSource[] = [];
  for (const item of obj.sources) {
    const parsed = parseSource(item);
    if ("error" in parsed) return parsed;
    sources.push(parsed);
  }
  return {
    request: {
      schema_version: CONTEXT_RUNTIME_VERSION,
      task_id: obj.task_id as string,
      principal: obj.principal as string,
      tenant_id: obj.tenant_id as string,
      allowed_fields: unique(obj.allowed_fields),
      requested_fields: unique(obj.requested_fields),
      budget_chars: obj.budget_chars,
      truncated: obj.truncated,
      truncation_surfaced: obj.truncation_surfaced,
      current_code_sha: obj.current_code_sha as string,
      signed_policy_revision: obj.signed_policy_revision as string,
      candidate_lesson_overrides_code: obj.candidate_lesson_overrides_code,
      candidate_lesson_overrides_policy: obj.candidate_lesson_overrides_policy,
      sources,
    },
  };
}

export function evaluateContextRuntime(request: ContextRuntimeRequest): ContextRuntimeVerdict {
  const denyReasons: string[] = [];
  const invalidateReasons: string[] = [];

  for (const source of request.sources) {
    if (!source.acl_allowed) denyReasons.push(`ACL denies context for ${source.source_id}`);
    if (source.deleted || source.revoked || source.stale) {
      invalidateReasons.push(`source ${source.source_id} is deleted, revoked or stale`);
    }
    if (source.authority === "code" && source.revision !== request.current_code_sha) {
      invalidateReasons.push(`code source ${source.source_id} does not match current SHA`);
    }
    if (source.authority === "policy" && source.revision !== request.signed_policy_revision) {
      invalidateReasons.push(`policy source ${source.source_id} does not match signed revision`);
    }
  }

  for (const field of request.requested_fields) {
    if (!request.allowed_fields.includes(field)) {
      denyReasons.push(`field ${field} is outside the task-bound projection`);
    }
  }

  const payloadChars = request.sources.reduce((sum, source) => sum + source.payload_chars, 0);
  if (payloadChars > request.budget_chars && !request.truncated) {
    denyReasons.push("context exceeds budget without truncation");
  }
  if (request.truncated && !request.truncation_surfaced) {
    denyReasons.push("truncation must be surfaced");
  }
  if (request.candidate_lesson_overrides_code) {
    denyReasons.push("candidate lesson memory cannot override current code");
  }
  if (request.candidate_lesson_overrides_policy) {
    denyReasons.push("candidate lesson memory cannot override signed policy");
  }

  if (denyReasons.length > 0) return verdict("DENY", unique(denyReasons));
  if (invalidateReasons.length > 0) return verdict("INVALIDATE", unique(invalidateReasons));
  return verdict(
    "CONTRACT_OK",
    ["advisory context runtime cannot authorize retrieval, execution or merge"],
    request.requested_fields
  );
}
