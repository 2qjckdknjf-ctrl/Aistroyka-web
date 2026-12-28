import { createHash } from "node:crypto";

export type AssuranceEnvironment = "local" | "staging" | "preprod" | "production";

export type AssuranceVerdictStatus = "PASS" | "FAIL" | "INCOMPLETE" | "STALE";

export type AssuranceGraphNode = {
  id: string;
  type: string;
  [key: string]: unknown;
};

export type AssuranceGraph = {
  schema_version: string;
  graph_id: string;
  requirement_id: string;
  requirement_revision: string;
  commit_sha: string;
  environment: AssuranceEnvironment;
  generated_at: string;
  tool_version: string;
  origin: string;
  nodes: AssuranceGraphNode[];
  edges: { from: string; to: string }[];
};

export type AssuranceEvalContext = {
  commitSha: string;
  environment: AssuranceEnvironment;
  requirementRevision: string;
  trustedVerifierDigests: string[];
  artifacts: Record<string, string>;
};

const ROOT_REQUIRED = [
  "schema_version",
  "graph_id",
  "requirement_id",
  "requirement_revision",
  "commit_sha",
  "environment",
  "generated_at",
  "tool_version",
  "origin",
  "nodes",
  "edges",
] as const;

const NODE_TYPES = new Set([
  "requirement",
  "acceptance_criterion",
  "verification_contract",
  "observation",
  "evidence",
  "verifier",
  "verdict",
]);

const ARTIFACT_HASH = /^sha256:[A-Za-z0-9._:-]{8,}$/;

export function digestArtifactContent(content: string): string {
  return `sha256:${createHash("sha256").update(content, "utf8").digest("hex")}`;
}

export function parseAssuranceGraph(raw: unknown): { graph: AssuranceGraph } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "graph must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of ROOT_REQUIRED) {
    if (!(key in obj)) return { error: `missing ${key}` };
  }
  if (obj.schema_version !== "ag_v1") return { error: "schema_version must be ag_v1" };
  if (typeof obj.commit_sha !== "string" || obj.commit_sha.length < 7) {
    return { error: "commit_sha required" };
  }
  if (typeof obj.requirement_revision !== "string" || !obj.requirement_revision.trim()) {
    return { error: "requirement_revision required" };
  }
  const env = obj.environment;
  if (env !== "local" && env !== "staging" && env !== "preprod" && env !== "production") {
    return { error: "environment invalid" };
  }
  if (!Array.isArray(obj.nodes) || obj.nodes.length < 1) return { error: "nodes required" };
  if (!Array.isArray(obj.edges)) return { error: "edges required" };
  for (const node of obj.nodes) {
    if (!node || typeof node !== "object" || Array.isArray(node)) return { error: "node invalid" };
    const n = node as Record<string, unknown>;
    if (typeof n.id !== "string" || !n.id) return { error: "node.id required" };
    if (typeof n.type !== "string" || !NODE_TYPES.has(n.type)) return { error: "node.type invalid" };
  }
  for (const edge of obj.edges) {
    if (!edge || typeof edge !== "object" || Array.isArray(edge)) return { error: "edge invalid" };
    const e = edge as Record<string, unknown>;
    if (typeof e.from !== "string" || typeof e.to !== "string") return { error: "edge endpoints required" };
  }
  return { graph: obj as AssuranceGraph };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function evaluateAssuranceGraph(
  graph: AssuranceGraph,
  ctx: AssuranceEvalContext
): { status: AssuranceVerdictStatus; reasons: string[] } {
  const reasons: string[] = [];
  const observations = graph.nodes.filter((n) => n.type === "observation");
  const evidence = graph.nodes.filter((n) => n.type === "evidence");
  const verifiers = graph.nodes.filter((n) => n.type === "verifier");
  const criteria = graph.nodes.filter((n) => n.type === "acceptance_criterion");
  const contracts = graph.nodes.filter((n) => n.type === "verification_contract");
  const requirements = graph.nodes.filter((n) => n.type === "requirement");
  const trusted = new Set((ctx.trustedVerifierDigests ?? []).map((digest) => digest.trim()).filter(Boolean));

  if (criteria.length < 1) reasons.push("no acceptance criteria");
  if (observations.length < 1) reasons.push("no observations");
  if (evidence.length < 1) reasons.push("no evidence");

  if (!ctx.requirementRevision || graph.requirement_revision !== ctx.requirementRevision) {
    reasons.push("requirement revision stale");
  }
  for (const requirement of requirements) {
    const revision = asString(requirement.revision);
    if (!revision || revision !== ctx.requirementRevision || revision !== graph.requirement_revision) {
      reasons.push(`requirement ${requirement.id} revision stale`);
    }
  }

  const independentOk = verifiers.some((v) => {
    const digest = asString(v.verifier_digest);
    const role = asString(v.role);
    return v.independent === true && digest.length >= 7 && role.length > 0 && trusted.has(digest);
  });
  if (!independentOk) {
    reasons.push("no independent verifier");
  }
  if (trusted.size < 1) {
    reasons.push("verifier identity not authenticated");
  }

  for (const criterion of criteria) {
    const criterionContracts = contracts.filter((contract) => contract.acceptance_criterion_id === criterion.id);
    if (criterionContracts.length < 1) {
      reasons.push(`acceptance criterion ${criterion.id} has no verification contract`);
      continue;
    }
    for (const contract of criterionContracts) {
      const contractObservations = observations.filter((obs) => obs.verification_contract_id === contract.id);
      if (contractObservations.length < 1) {
        reasons.push(`verification contract ${contract.id} has no observation`);
      }
    }
  }

  for (const obs of observations) {
    if (obs.result === "missing") reasons.push(`observation ${obs.id} missing`);
    else if (obs.result === "fail") reasons.push(`observation ${obs.id} failed`);
    else if (obs.result !== "pass") reasons.push(`observation ${obs.id} unknown result`);
  }

  const evidencedObs = new Set(evidence.map((ev) => asString(ev.observation_id)));
  for (const obs of observations) {
    if (!evidencedObs.has(obs.id)) reasons.push(`observation ${obs.id} has no evidence`);
  }

  for (const ev of evidence) {
    if (ev.commit_sha !== ctx.commitSha) reasons.push(`evidence ${ev.id} stale commit`);
    if (ev.environment !== ctx.environment) reasons.push(`evidence ${ev.id} stale environment`);
    for (const field of ["artifact_hash", "recorded_at", "tool_version", "origin"] as const) {
      if (typeof ev[field] !== "string" || !asString(ev[field])) {
        reasons.push(`evidence ${ev.id} missing ${field}`);
      }
    }
    const hash = asString(ev.artifact_hash);
    const hashValid = Boolean(hash && ARTIFACT_HASH.test(hash));
    if (hash && !hashValid) {
      reasons.push(`evidence ${ev.id} invalid artifact_hash`);
    }
    const content = ctx.artifacts?.[ev.id];
    if (typeof content !== "string") {
      reasons.push(`evidence ${ev.id} missing artifact content`);
    } else if (hashValid && digestArtifactContent(content) !== hash.toLowerCase()) {
      reasons.push(`evidence ${ev.id} tampered artifact`);
    }
  }

  if (graph.commit_sha !== ctx.commitSha) reasons.push("graph commit_sha stale");
  if (graph.environment !== ctx.environment) reasons.push("graph environment stale");

  if (reasons.some((r) => r.includes("failed") || r.includes("tampered"))) return { status: "FAIL", reasons };
  if (reasons.some((r) => r.includes("stale"))) return { status: "STALE", reasons };
  if (reasons.length > 0) return { status: "INCOMPLETE", reasons };
  return { status: "PASS", reasons };
}
