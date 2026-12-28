import { containsSecrets } from "@/lib/platform/ai-governance/secret-detection";

export const RETRIEVAL_GATE_VERSION = "rg_v1";

export type RetrievalModality = "text" | "code" | "image" | "audio" | "unsupported";

export type RetrievalSource = {
  source_id: string;
  tenant_id: string;
  namespace: string;
  repo: string;
  ref: string;
  commit_sha: string;
  span: string;
  revision: string;
  encoder_digest: string;
  classification: "public" | "internal" | "confidential";
  acl: string[];
  deleted: boolean;
  revoked: boolean;
  stale: boolean;
  poisoned: boolean;
  modality: RetrievalModality;
  graph_truth: boolean;
  vector_candidate: boolean;
  snippet?: string;
};

export type RetrievalQuery = {
  schema_version: string;
  tenant_id: string;
  principal: string;
  namespace: string;
  expected_repo: string;
  expected_ref: string;
  expected_commit_sha: string;
  expected_revision: string;
  encoder_digest: string;
  requested_modality: RetrievalModality;
  supported_modalities: RetrievalModality[];
  sources: RetrievalSource[];
  candidate_ids: string[];
  partial_reindex: boolean;
  external_embedding_requested: boolean;
  egress_grant: boolean;
};

export type RetrievalAdmission = {
  decision: "DENY" | "INVALIDATE" | "CONTRACT_OK";
  retrieve: false;
  external_embedding: false;
  allowed_source_ids: string[];
  reasons: string[];
  advisory: true;
};

const MODALITIES = new Set<RetrievalModality>(["text", "code", "image", "audio", "unsupported"]);

function deny(
  decision: RetrievalAdmission["decision"],
  reasons: string[]
): RetrievalAdmission {
  return {
    decision,
    retrieve: false,
    external_embedding: false,
    allowed_source_ids: [],
    reasons,
    advisory: true,
  };
}

export function parseRetrievalQuery(raw: unknown): { query: RetrievalQuery } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "query must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== RETRIEVAL_GATE_VERSION) return { error: "schema_version must be rg_v1" };
  for (const key of [
    "tenant_id",
    "principal",
    "namespace",
    "expected_repo",
    "expected_ref",
    "expected_commit_sha",
    "expected_revision",
    "encoder_digest",
  ] as const) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  if (typeof obj.requested_modality !== "string" || !MODALITIES.has(obj.requested_modality as RetrievalModality)) {
    return { error: "requested_modality invalid" };
  }
  if (!Array.isArray(obj.supported_modalities) || !Array.isArray(obj.sources) || !Array.isArray(obj.candidate_ids)) {
    return { error: "sources and candidates required" };
  }
  if (
    typeof obj.partial_reindex !== "boolean" ||
    typeof obj.external_embedding_requested !== "boolean" ||
    typeof obj.egress_grant !== "boolean"
  ) {
    return { error: "retrieval flags required" };
  }
  return { query: obj as RetrievalQuery };
}

export function evaluateRetrievalAdmission(query: RetrievalQuery): RetrievalAdmission {
  if (query.schema_version !== RETRIEVAL_GATE_VERSION) {
    return deny("DENY", ["schema_version must be rg_v1"]);
  }
  if (!query.tenant_id.trim() || !query.principal.trim()) {
    return deny("DENY", ["tenant and principal required before retrieval"]);
  }
  if (
    query.requested_modality === "unsupported" ||
    !query.supported_modalities.includes(query.requested_modality)
  ) {
    return deny("DENY", ["unsupported modality denies retrieval"]);
  }
  if (query.external_embedding_requested && !query.egress_grant) {
    return deny("DENY", ["external embedding call requires an egress grant"]);
  }
  if (query.partial_reindex) {
    return deny("INVALIDATE", ["partial reindex invalidates retrieval"]);
  }

  const sources = new Map<string, RetrievalSource[]>();
  for (const source of query.sources) {
    const existing = sources.get(source.source_id);
    if (existing) existing.push(source);
    else sources.set(source.source_id, [source]);
  }
  const allowed: string[] = [];

  for (const candidateId of query.candidate_ids) {
    const matches = sources.get(candidateId);
    if (!matches) return deny("DENY", [`unknown source ${candidateId} denies retrieval`]);
    for (const source of matches) {
      if (source.tenant_id !== query.tenant_id) {
        return deny("DENY", ["cross-tenant neighbor denies retrieval"]);
      }
      if (source.namespace !== query.namespace) {
        return deny("DENY", ["namespace mismatch denies retrieval"]);
      }
      if (!source.acl.includes(query.principal)) {
        return deny("DENY", ["ACL denies retrieval before rerank or output"]);
      }
      if (source.deleted || source.revoked) {
        return deny("INVALIDATE", ["deleted or revoked source invalidates retrieval"]);
      }
      if (
        source.repo !== query.expected_repo ||
        source.ref !== query.expected_ref ||
        source.commit_sha !== query.expected_commit_sha ||
        source.revision !== query.expected_revision
      ) {
        return deny("INVALIDATE", ["changed source SHA or revision invalidates retrieval"]);
      }
      if (source.stale || source.encoder_digest !== query.encoder_digest) {
        return deny("INVALIDATE", ["stale source or encoder change invalidates retrieval"]);
      }
      if (source.poisoned || containsSecrets(source.snippet)) {
        return deny("DENY", ["poisoned source denies retrieval"]);
      }
      if (source.graph_truth && !source.vector_candidate) {
        return deny("DENY", ["graph truth is not a vector retrieval verdict"]);
      }
    }
    allowed.push(candidateId);
  }

  return {
    decision: "CONTRACT_OK",
    retrieve: false,
    external_embedding: false,
    allowed_source_ids: allowed,
    reasons: ["R1 retrieval contract accepted; no index query or embedding call in this slice"],
    advisory: true,
  };
}
