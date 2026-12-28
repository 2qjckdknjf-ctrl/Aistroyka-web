import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateRetrievalAdmission,
  parseRetrievalQuery,
  type RetrievalQuery,
  type RetrievalSource,
} from "./retrieval-gate.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/retrieval_gate.allowed.json");
const ENCODER = "sha256:encoder-rg-v1";
const SHA = "fbd6f5a2c7b3db6fc365c453291b23b1bd5f80a7";

function source(overrides: Partial<RetrievalSource> = {}): RetrievalSource {
  return {
    source_id: "SRC-AUTH-001",
    tenant_id: "tenant-a",
    namespace: "repo:aistroyka",
    repo: "Aistroyka-web",
    ref: "main",
    commit_sha: SHA,
    span: "apps/web/middleware.ts:1-20",
    revision: "r1",
    encoder_digest: ENCODER,
    classification: "internal",
    acl: ["reviewer-1"],
    deleted: false,
    revoked: false,
    stale: false,
    poisoned: false,
    modality: "code",
    graph_truth: false,
    vector_candidate: true,
    snippet: "export function middleware() {}",
    ...overrides,
  };
}

function query(overrides: Partial<RetrievalQuery> = {}): RetrievalQuery {
  return {
    schema_version: "rg_v1",
    tenant_id: "tenant-a",
    principal: "reviewer-1",
    namespace: "repo:aistroyka",
    expected_repo: "Aistroyka-web",
    expected_ref: "main",
    expected_commit_sha: SHA,
    expected_revision: "r1",
    encoder_digest: ENCODER,
    requested_modality: "code",
    supported_modalities: ["text", "code"],
    sources: [source()],
    candidate_ids: ["SRC-AUTH-001"],
    partial_reindex: false,
    external_embedding_requested: false,
    egress_grant: false,
    ...overrides,
  };
}

describe("GROW-RETRIEVAL-011 advisory ACL gate", () => {
  it("accepts the allowed fixture without retrieving or calling embeddings", () => {
    const parsed = parseRetrievalQuery(JSON.parse(readFileSync(fixturePath, "utf8")));
    expect("query" in parsed).toBe(true);
    if (!("query" in parsed)) throw new Error(parsed.error);
    const verdict = evaluateRetrievalAdmission(parsed.query);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.retrieve).toBe(false);
    expect(verdict.external_embedding).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies ACL failures before output, including a cross-tenant neighbor", () => {
    expect(
      evaluateRetrievalAdmission(query({ sources: [source({ acl: ["other-user"] })] })).reasons
    ).toContain("ACL denies retrieval before rerank or output");
    expect(
      evaluateRetrievalAdmission(query({ sources: [source({ tenant_id: "tenant-b" })] })).decision
    ).toBe("DENY");
    expect(
      evaluateRetrievalAdmission(query({ sources: [source({ namespace: "repo:other" })] })).reasons
    ).toContain("namespace mismatch denies retrieval");
  });

  it("invalidates deleted, revoked, stale, encoder-changed and partial-reindex sources", () => {
    expect(evaluateRetrievalAdmission(query({ sources: [source({ deleted: true })] })).decision).toBe(
      "INVALIDATE"
    );
    expect(evaluateRetrievalAdmission(query({ sources: [source({ revoked: true })] })).decision).toBe(
      "INVALIDATE"
    );
    expect(evaluateRetrievalAdmission(query({ sources: [source({ stale: true })] })).decision).toBe(
      "INVALIDATE"
    );
    expect(
      evaluateRetrievalAdmission(query({ sources: [source({ encoder_digest: "sha256:other-encoder" })] }))
        .decision
    ).toBe("INVALIDATE");
    expect(evaluateRetrievalAdmission(query({ partial_reindex: true })).decision).toBe("INVALIDATE");
    expect(
      evaluateRetrievalAdmission(
        query({ sources: [source({ commit_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" })] })
      ).reasons
    ).toContain("changed source SHA or revision invalidates retrieval");
    expect(
      evaluateRetrievalAdmission(query({ sources: [source({ revision: "r0" })] })).decision
    ).toBe("INVALIDATE");
  });

  it("denies poisoned sources, unsupported modalities and graph-truth-as-verdict", () => {
    expect(evaluateRetrievalAdmission(query({ sources: [source({ poisoned: true })] })).decision).toBe(
      "DENY"
    );
    expect(evaluateRetrievalAdmission(query({ requested_modality: "image" })).decision).toBe("DENY");
    expect(
      evaluateRetrievalAdmission(query({ sources: [source({ modality: "image" })] })).reasons
    ).toContain("unsupported modality denies retrieval");
    expect(
      evaluateRetrievalAdmission(query({ sources: [source({ modality: "unsupported" })] })).decision
    ).toBe("DENY");
    expect(
      evaluateRetrievalAdmission(
        query({ sources: [source({ graph_truth: true, vector_candidate: false })] })
      ).reasons
    ).toContain("graph truth is not a vector retrieval verdict");
    expect(
      evaluateRetrievalAdmission(
        query({ sources: [source({ graph_truth: true, vector_candidate: true })] })
      ).decision
    ).toBe("DENY");
    expect(
      evaluateRetrievalAdmission(
        query({ sources: [source({ snippet: "sk-abcdefghijklmnopqrstuvwxyz123456" })] })
      ).reasons
    ).toContain("poisoned source denies retrieval");
  });

  it("denies an external embedding call without an egress grant", () => {
    const verdict = evaluateRetrievalAdmission(query({ external_embedding_requested: true }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.external_embedding).toBe(false);
    expect(verdict.reasons).toContain("external embedding call requires an egress grant");
  });
});
