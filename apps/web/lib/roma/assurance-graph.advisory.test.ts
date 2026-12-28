import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateAssuranceGraph,
  parseAssuranceGraph,
  type AssuranceEvalContext,
  type AssuranceGraph,
} from "./assurance-graph.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(
  repoRoot,
  "docs/roma/fixtures/assurance_graph.REQ-AUTH-PROJECT-001.json"
);

const OWN_ARTIFACT = "roma-fixture-own-project-evidence-v1";
const FOREIGN_ARTIFACT = "roma-fixture-foreign-project-evidence-v1";
const TRUSTED_VERIFIER = "sha256:roma-ver-009-fixture-reviewer";

function loadFixture(): AssuranceGraph {
  const parsed = parseAssuranceGraph(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.graph;
}

function matchingContext(graph: AssuranceGraph): AssuranceEvalContext {
  return {
    commitSha: graph.commit_sha,
    environment: graph.environment,
    requirementRevision: graph.requirement_revision,
    trustedVerifierDigests: [TRUSTED_VERIFIER],
    artifacts: {
      "EV-OWN-PROJECT": OWN_ARTIFACT,
      "EV-FOREIGN-PROJECT": FOREIGN_ARTIFACT,
    },
  };
}

describe("ROMA-VER-009 assurance graph (advisory)", () => {
  it("parses the REQ-AUTH-PROJECT-001 fixture", () => {
    const graph = loadFixture();
    expect(graph.requirement_id).toBe("REQ-AUTH-PROJECT-001");
    expect(graph.nodes.filter((n) => n.type === "acceptance_criterion")).toHaveLength(2);
    expect(graph.nodes.find((n) => n.id === "EV-OWN-PROJECT")?.artifact_hash).toBe(
      "sha256:ed879bbd3576d23b23ea2cf4a3bd7d6b91e6ba89e8007d08eda445d7e08982bb"
    );
  });

  it("does not PASS when an observation is missing", () => {
    const graph = loadFixture();
    const nodes = graph.nodes.map((n) =>
      n.id === "OBS-FOREIGN-PROJECT" ? { ...n, result: "missing" } : n
    );
    const verdict = evaluateAssuranceGraph({ ...graph, nodes }, matchingContext(graph));
    expect(verdict.status).toBe("INCOMPLETE");
  });

  it("marks evidence STALE when the commit SHA changes", () => {
    const graph = loadFixture();
    const verdict = evaluateAssuranceGraph(graph, {
      ...matchingContext(graph),
      commitSha: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
    });
    expect(verdict.status).toBe("STALE");
    expect(verdict.reasons.some((r) => r.includes("stale"))).toBe(true);
  });

  it("PASSes the fixture only against the recorded SHA, environment, revision and artifacts", () => {
    const graph = loadFixture();
    const verdict = evaluateAssuranceGraph(graph, matchingContext(graph));
    expect(verdict.status).toBe("PASS");
  });

  it("rejects claimed independent:true without digest and role", () => {
    const graph = loadFixture();
    const nodes = graph.nodes.map((n) =>
      n.id === "VER-INDEPENDENT"
        ? { id: n.id, type: "verifier", independent: true }
        : n
    );
    const verdict = evaluateAssuranceGraph({ ...graph, nodes }, matchingContext(graph));
    expect(verdict.status).toBe("INCOMPLETE");
    expect(verdict.reasons).toContain("no independent verifier");
  });

  it("rejects invalid artifact_hash shapes", () => {
    const graph = loadFixture();
    const nodes = graph.nodes.map((n) =>
      n.id === "EV-OWN-PROJECT" ? { ...n, artifact_hash: "not-a-digest" } : n
    );
    const verdict = evaluateAssuranceGraph({ ...graph, nodes }, matchingContext(graph));
    expect(verdict.status).toBe("INCOMPLETE");
    expect(verdict.reasons.some((r) => r.includes("invalid artifact_hash"))).toBe(true);
  });

  it("FAILs when an observation result is fail", () => {
    const graph = loadFixture();
    const nodes = graph.nodes.map((n) =>
      n.id === "OBS-OWN-PROJECT" ? { ...n, result: "fail" } : n
    );
    const verdict = evaluateAssuranceGraph({ ...graph, nodes }, matchingContext(graph));
    expect(verdict.status).toBe("FAIL");
  });

  it("marks the graph STALE when the expected requirement revision changes", () => {
    const graph = loadFixture();
    const verdict = evaluateAssuranceGraph(graph, {
      ...matchingContext(graph),
      requirementRevision: "r2",
    });
    expect(verdict.status).toBe("STALE");
    expect(verdict.reasons).toContain("requirement revision stale");
  });

  it("marks evidence STALE when the evaluation environment changes", () => {
    const graph = loadFixture();
    const verdict = evaluateAssuranceGraph(graph, {
      ...matchingContext(graph),
      environment: "staging",
    });
    expect(verdict.status).toBe("STALE");
    expect(verdict.reasons.some((r) => r.includes("stale environment"))).toBe(true);
  });

  it("FAILs when artifact content no longer matches the recorded digest", () => {
    const graph = loadFixture();
    const verdict = evaluateAssuranceGraph(graph, {
      ...matchingContext(graph),
      artifacts: {
        "EV-OWN-PROJECT": "tampered-own-project-evidence",
        "EV-FOREIGN-PROJECT": FOREIGN_ARTIFACT,
      },
    });
    expect(verdict.status).toBe("FAIL");
    expect(verdict.reasons.some((r) => r.includes("tampered artifact"))).toBe(true);
  });

  it("does not PASS when artifact content is absent", () => {
    const graph = loadFixture();
    const verdict = evaluateAssuranceGraph(graph, {
      ...matchingContext(graph),
      artifacts: {},
    });
    expect(verdict.status).toBe("INCOMPLETE");
    expect(verdict.reasons.some((r) => r.includes("missing artifact content"))).toBe(true);
  });

  it("does not PASS when the claimed verifier digest is not in the trusted set", () => {
    const graph = loadFixture();
    const verdict = evaluateAssuranceGraph(graph, {
      ...matchingContext(graph),
      trustedVerifierDigests: ["sha256:someone-else-reviewer"],
    });
    expect(verdict.status).toBe("INCOMPLETE");
    expect(verdict.reasons).toContain("no independent verifier");
  });

  it("does not let an executor PASS claim override a failed observation", () => {
    const graph = loadFixture();
    const nodes = graph.nodes.map((n) => {
      if (n.id === "OBS-OWN-PROJECT") return { ...n, result: "fail" };
      if (n.id === "VRD-REQ-AUTH-PROJECT-001") return { ...n, status: "PASS" };
      return n;
    });
    const verdict = evaluateAssuranceGraph({ ...graph, nodes }, matchingContext(graph));
    expect(verdict.status).toBe("FAIL");
  });

  it("does not PASS when mandatory acceptance criteria have no observations", () => {
    const graph = loadFixture();
    const nodes = graph.nodes.filter((n) => n.type !== "observation" && n.type !== "evidence");
    const verdict = evaluateAssuranceGraph({ ...graph, nodes }, matchingContext(graph));
    expect(verdict.status).toBe("INCOMPLETE");
    expect(verdict.reasons).toContain("no observations");
  });

  it("marks the graph STALE when a requirement node revision does not match", () => {
    const graph = loadFixture();
    const nodes = graph.nodes.map((n) =>
      n.id === "REQ-AUTH-PROJECT-001" ? { ...n, revision: "r0" } : n
    );
    const verdict = evaluateAssuranceGraph({ ...graph, nodes }, matchingContext(graph));
    expect(verdict.status).toBe("STALE");
    expect(verdict.reasons.some((r) => r.includes("requirement") && r.includes("revision stale"))).toBe(
      true
    );
  });

  it("does not PASS when an observation result is unknown", () => {
    const graph = loadFixture();
    const nodes = graph.nodes.map((n) =>
      n.id === "OBS-FOREIGN-PROJECT" ? { ...n, result: "skipped" } : n
    );
    const verdict = evaluateAssuranceGraph({ ...graph, nodes }, matchingContext(graph));
    expect(verdict.status).toBe("INCOMPLETE");
    expect(verdict.reasons.some((r) => r.includes("unknown result"))).toBe(true);
  });
});
