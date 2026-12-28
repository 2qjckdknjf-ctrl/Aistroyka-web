export type DependencyNodeKind =
  | "requirement"
  | "code"
  | "config"
  | "schema"
  | "dependency"
  | "test";

export type EdgeCertainty = "certain" | "uncertain" | "dynamic" | "unknown";

export type DependencyNode = {
  id: string;
  kind: DependencyNodeKind;
  revision: string;
  commit_sha: string;
  path?: string;
  deleted?: boolean;
};

export type DependencyEdge = {
  from: string;
  to: string;
  certainty: EdgeCertainty;
};

export type DependencyGraph = {
  schema_version: "dg_v1";
  graph_id: string;
  commit_sha: string;
  generated_at: string;
  tool_version: string;
  origin: string;
  nodes: DependencyNode[];
  edges: DependencyEdge[];
};

export type DependencyChangeSet = {
  commit_sha: string;
  changed_node_ids: string[];
  deleted_node_ids?: string[];
  unknown_paths?: string[];
};

export type EvidenceBinding = {
  evidence_id: string;
  requirement_id: string;
  test_ids: string[];
  commit_sha: string;
};

export type DependencyStalenessResult = {
  impacted_requirement_ids: string[];
  impacted_test_ids: string[];
  stale_evidence_ids: string[];
  conservative_revalidation: boolean;
  reasons: string[];
};

const NODE_KINDS = new Set<DependencyNodeKind>([
  "requirement",
  "code",
  "config",
  "schema",
  "dependency",
  "test",
]);

const EDGE_CERTAINTY = new Set<EdgeCertainty>(["certain", "uncertain", "dynamic", "unknown"]);

const ROOT_REQUIRED = [
  "schema_version",
  "graph_id",
  "commit_sha",
  "generated_at",
  "tool_version",
  "origin",
  "nodes",
  "edges",
] as const;

function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort();
}

function isUncertain(certainty: EdgeCertainty): boolean {
  switch (certainty) {
    case "certain":
      return false;
    case "uncertain":
    case "dynamic":
    case "unknown":
      return true;
    default: {
      const exhaustive: never = certainty;
      return exhaustive;
    }
  }
}

export function parseDependencyGraph(raw: unknown): { graph: DependencyGraph } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "graph must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of ROOT_REQUIRED) {
    if (!(key in obj)) return { error: `missing ${key}` };
  }
  if (obj.schema_version !== "dg_v1") return { error: "schema_version must be dg_v1" };
  if (typeof obj.commit_sha !== "string" || obj.commit_sha.length < 7) {
    return { error: "commit_sha required" };
  }
  if (!Array.isArray(obj.nodes) || obj.nodes.length < 1) return { error: "nodes required" };
  if (!Array.isArray(obj.edges)) return { error: "edges required" };

  const ids = new Set<string>();
  for (const node of obj.nodes) {
    if (!node || typeof node !== "object" || Array.isArray(node)) return { error: "node invalid" };
    const n = node as Record<string, unknown>;
    if (typeof n.id !== "string" || !n.id) return { error: "node.id required" };
    if (typeof n.kind !== "string" || !NODE_KINDS.has(n.kind as DependencyNodeKind)) {
      return { error: "node.kind invalid" };
    }
    if (typeof n.revision !== "string" || !n.revision) return { error: "node.revision required" };
    if (typeof n.commit_sha !== "string" || n.commit_sha.length < 7) {
      return { error: "node.commit_sha required" };
    }
    ids.add(n.id);
  }

  for (const edge of obj.edges) {
    if (!edge || typeof edge !== "object" || Array.isArray(edge)) return { error: "edge invalid" };
    const e = edge as Record<string, unknown>;
    if (typeof e.from !== "string" || typeof e.to !== "string") return { error: "edge endpoints required" };
    if (!ids.has(e.from) || !ids.has(e.to)) return { error: "edge references missing node" };
    if (typeof e.certainty !== "string" || !EDGE_CERTAINTY.has(e.certainty as EdgeCertainty)) {
      return { error: "edge.certainty required" };
    }
  }

  return { graph: obj as DependencyGraph };
}

function indexGraph(graph: DependencyGraph): {
  nodes: Map<string, DependencyNode>;
  outgoing: Map<string, DependencyEdge[]>;
  incoming: Map<string, DependencyEdge[]>;
} {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const outgoing = new Map<string, DependencyEdge[]>();
  const incoming = new Map<string, DependencyEdge[]>();
  for (const edge of graph.edges) {
    const out = outgoing.get(edge.from) ?? [];
    out.push(edge);
    outgoing.set(edge.from, out);
    const inn = incoming.get(edge.to) ?? [];
    inn.push(edge);
    incoming.set(edge.to, inn);
  }
  return { nodes, outgoing, incoming };
}

function walk(
  startIds: string[],
  adjacency: Map<string, DependencyEdge[]>,
  nextId: (edge: DependencyEdge) => string
): { visited: Set<string>; uncertain: boolean } {
  const visited = new Set<string>();
  const queue = [...startIds];
  let uncertain = false;
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || visited.has(current)) continue;
    visited.add(current);
    for (const edge of adjacency.get(current) ?? []) {
      if (isUncertain(edge.certainty)) uncertain = true;
      const next = nextId(edge);
      if (!visited.has(next)) queue.push(next);
    }
  }
  return { visited, uncertain };
}

export function evaluateDependencyStaleness(
  graph: DependencyGraph,
  change: DependencyChangeSet,
  evidence: EvidenceBinding[]
): DependencyStalenessResult {
  const { nodes, outgoing, incoming } = indexGraph(graph);
  const reasons: string[] = [];
  const seedIds = uniqueSorted([
    ...change.changed_node_ids,
    ...(change.deleted_node_ids ?? []),
    ...graph.nodes.filter((node) => node.deleted).map((node) => node.id),
  ]);

  let conservative = false;
  const unknownPaths = (change.unknown_paths ?? []).map((path) => path.trim()).filter(Boolean);
  if (unknownPaths.length > 0) {
    conservative = true;
    reasons.push("unknown dependency path requires conservative revalidation");
  }

  const missingSeeds = seedIds.filter((id) => !nodes.has(id));
  if (missingSeeds.length > 0) {
    conservative = true;
    reasons.push("changed node missing from graph requires conservative revalidation");
  }

  const unboundNodes = graph.nodes.filter((node) => node.commit_sha !== graph.commit_sha);
  if (unboundNodes.length > 0) {
    conservative = true;
    reasons.push("node commit_sha is not bound to graph commit_sha");
  }

  const presentSeeds = seedIds.filter((id) => nodes.has(id));
  const reverse = walk(presentSeeds, incoming, (edge) => edge.from);
  if (reverse.uncertain) {
    conservative = true;
    reasons.push("uncertain dependency edge requires conservative revalidation");
  }

  const requirementIds = conservative
    ? graph.nodes.filter((node) => node.kind === "requirement").map((node) => node.id)
    : [...reverse.visited].filter((id) => nodes.get(id)?.kind === "requirement");

  const forward = walk(requirementIds, outgoing, (edge) => edge.to);
  if (forward.uncertain) {
    conservative = true;
    reasons.push("uncertain dependency edge requires conservative revalidation");
  }

  const impactedRequirements = uniqueSorted(
    conservative
      ? graph.nodes.filter((node) => node.kind === "requirement").map((node) => node.id)
      : requirementIds
  );
  const impactedTests = uniqueSorted(
    [...forward.visited, ...presentSeeds].filter((id) => nodes.get(id)?.kind === "test")
  );

  const staleEvidence = uniqueSorted(
    evidence
      .filter((item) => impactedRequirements.includes(item.requirement_id))
      .filter((item) => item.commit_sha !== change.commit_sha || seedIds.length > 0)
      .map((item) => item.evidence_id)
  );

  if (seedIds.length < 1 && unknownPaths.length < 1) {
    return {
      impacted_requirement_ids: [],
      impacted_test_ids: [],
      stale_evidence_ids: [],
      conservative_revalidation: false,
      reasons: [],
    };
  }

  if (impactedRequirements.length > 0) {
    reasons.push("impacted requirement evidence is stale until revalidated");
  }

  return {
    impacted_requirement_ids: impactedRequirements,
    impacted_test_ids: impactedTests,
    stale_evidence_ids: staleEvidence,
    conservative_revalidation: conservative,
    reasons: uniqueSorted(reasons),
  };
}

export function applyGreenTestRerun(
  result: DependencyStalenessResult,
  greenTestIds: string[]
): DependencyStalenessResult {
  if (result.stale_evidence_ids.length < 1) return result;
  const green = uniqueSorted(greenTestIds);
  return {
    ...result,
    reasons: uniqueSorted([
      ...result.reasons,
      green.length > 0
        ? "green test rerun cannot clear stale evidence"
        : "missing green tests cannot clear stale evidence",
    ]),
  };
}
