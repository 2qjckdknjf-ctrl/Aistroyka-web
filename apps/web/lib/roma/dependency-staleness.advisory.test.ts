import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  applyGreenTestRerun,
  evaluateDependencyStaleness,
  parseDependencyGraph,
  type DependencyGraph,
  type EvidenceBinding,
} from "./dependency-staleness.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(
  repoRoot,
  "docs/roma/fixtures/dependency_graph.REQ-AUTH-PROJECT-001.json"
);

const NEXT_SHA = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

function loadFixture(): DependencyGraph {
  const parsed = parseDependencyGraph(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.graph;
}

function evidenceFor(graph: DependencyGraph): EvidenceBinding[] {
  return [
    {
      evidence_id: "EV-AUTH",
      requirement_id: "REQ-AUTH-PROJECT-001",
      test_ids: ["TEST-ANALYZE-VIDEO"],
      commit_sha: graph.commit_sha,
    },
    {
      evidence_id: "EV-PUBLIC-COPY",
      requirement_id: "REQ-PUBLIC-COPY-001",
      test_ids: ["TEST-PUBLIC-COPY"],
      commit_sha: graph.commit_sha,
    },
  ];
}

describe("GROW-AUDIT-007 dependency staleness (advisory)", () => {
  it("parses the requirement-to-code fixture with explicit edge certainty", () => {
    const graph = loadFixture();
    expect(graph.schema_version).toBe("dg_v1");
    expect(graph.nodes.some((node) => node.kind === "requirement")).toBe(true);
    expect(graph.edges.every((edge) => edge.certainty === "certain")).toBe(true);
  });

  it("invalidates auth evidence when middleware changes", () => {
    const graph = loadFixture();
    const result = evaluateDependencyStaleness(
      graph,
      { commit_sha: NEXT_SHA, changed_node_ids: ["CODE-AUTH-MIDDLEWARE"] },
      evidenceFor(graph)
    );
    expect(result.impacted_requirement_ids).toEqual(["REQ-AUTH-PROJECT-001"]);
    expect(result.impacted_test_ids).toEqual(["TEST-ANALYZE-VIDEO"]);
    expect(result.stale_evidence_ids).toEqual(["EV-AUTH"]);
    expect(result.conservative_revalidation).toBe(false);
  });

  it("invalidates auth evidence when config or schema changes", () => {
    const graph = loadFixture();
    const config = evaluateDependencyStaleness(
      graph,
      { commit_sha: NEXT_SHA, changed_node_ids: ["CFG-WRANGLER"] },
      evidenceFor(graph)
    );
    const schema = evaluateDependencyStaleness(
      graph,
      { commit_sha: NEXT_SHA, changed_node_ids: ["SCHEMA-ACCOUNTS"] },
      evidenceFor(graph)
    );
    expect(config.stale_evidence_ids).toEqual(["EV-AUTH"]);
    expect(schema.stale_evidence_ids).toEqual(["EV-AUTH"]);
  });

  it("invalidates every lockfile-bound requirement after a lockfile change", () => {
    const graph = loadFixture();
    const result = evaluateDependencyStaleness(
      graph,
      { commit_sha: NEXT_SHA, changed_node_ids: ["DEP-BUN-LOCK"] },
      evidenceFor(graph)
    );
    expect(result.impacted_requirement_ids).toEqual([
      "REQ-AUTH-PROJECT-001",
      "REQ-PUBLIC-COPY-001",
    ]);
    expect(result.stale_evidence_ids).toEqual(["EV-AUTH", "EV-PUBLIC-COPY"]);
  });

  it("leaves unrelated evidence current", () => {
    const graph = loadFixture();
    const result = evaluateDependencyStaleness(
      graph,
      { commit_sha: NEXT_SHA, changed_node_ids: ["CODE-UNRELATED-README"] },
      evidenceFor(graph)
    );
    expect(result.impacted_requirement_ids).toEqual([]);
    expect(result.stale_evidence_ids).toEqual([]);
  });

  it("marks deleted-requirement evidence stale", () => {
    const graph = loadFixture();
    const result = evaluateDependencyStaleness(
      graph,
      {
        commit_sha: NEXT_SHA,
        changed_node_ids: [],
        deleted_node_ids: ["REQ-AUTH-PROJECT-001"],
      },
      evidenceFor(graph)
    );
    expect(result.impacted_requirement_ids).toEqual(["REQ-AUTH-PROJECT-001"]);
    expect(result.stale_evidence_ids).toEqual(["EV-AUTH"]);
  });

  it("requires conservative revalidation for a dynamic or unknown edge", () => {
    const graph = loadFixture();
    const withUnknown: DependencyGraph = {
      ...graph,
      edges: [
        ...graph.edges,
        { from: "REQ-AUTH-PROJECT-001", to: "CODE-ANALYZE-VIDEO", certainty: "dynamic" },
      ],
    };
    const result = evaluateDependencyStaleness(
      withUnknown,
      { commit_sha: NEXT_SHA, changed_node_ids: ["CODE-ANALYZE-VIDEO"] },
      evidenceFor(withUnknown)
    );
    expect(result.conservative_revalidation).toBe(true);
    expect(result.impacted_requirement_ids).toEqual([
      "REQ-AUTH-PROJECT-001",
      "REQ-PUBLIC-COPY-001",
    ]);
  });

  it("does not let a green test rerun clear stale evidence", () => {
    const graph = loadFixture();
    const stale = evaluateDependencyStaleness(
      graph,
      { commit_sha: NEXT_SHA, changed_node_ids: ["CODE-AUTH-MIDDLEWARE"] },
      evidenceFor(graph)
    );
    const afterGreen = applyGreenTestRerun(stale, ["TEST-ANALYZE-VIDEO"]);
    expect(afterGreen.stale_evidence_ids).toEqual(["EV-AUTH"]);
    expect(afterGreen.reasons).toContain("green test rerun cannot clear stale evidence");
  });

  it("requires conservative revalidation when a changed path is unknown", () => {
    const graph = loadFixture();
    const result = evaluateDependencyStaleness(
      graph,
      {
        commit_sha: NEXT_SHA,
        changed_node_ids: [],
        unknown_paths: ["apps/web/lib/unknown-dynamic-import.ts"],
      },
      evidenceFor(graph)
    );
    expect(result.conservative_revalidation).toBe(true);
    expect(result.stale_evidence_ids).toEqual(["EV-AUTH", "EV-PUBLIC-COPY"]);
  });

  it("returns the same impacted set on a repeated run", () => {
    const graph = loadFixture();
    const change = { commit_sha: NEXT_SHA, changed_node_ids: ["CFG-WRANGLER"] };
    const first = evaluateDependencyStaleness(graph, change, evidenceFor(graph));
    const second = evaluateDependencyStaleness(graph, change, evidenceFor(graph));
    expect(second).toEqual(first);
  });

  it("requires conservative revalidation when a node SHA is not bound to the graph SHA", () => {
    const graph = loadFixture();
    const unbound: DependencyGraph = {
      ...graph,
      nodes: graph.nodes.map((node) =>
        node.id === "CODE-AUTH-MIDDLEWARE"
          ? { ...node, commit_sha: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" }
          : node
      ),
    };
    const result = evaluateDependencyStaleness(
      unbound,
      { commit_sha: NEXT_SHA, changed_node_ids: ["CODE-AUTH-MIDDLEWARE"] },
      evidenceFor(unbound)
    );
    expect(result.conservative_revalidation).toBe(true);
    expect(result.stale_evidence_ids).toEqual(["EV-AUTH", "EV-PUBLIC-COPY"]);
    expect(result.reasons).toContain("node commit_sha is not bound to graph commit_sha");
  });
});
