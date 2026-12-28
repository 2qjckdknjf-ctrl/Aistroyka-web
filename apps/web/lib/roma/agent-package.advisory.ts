import { createHash } from "node:crypto";

export const AGENT_PACKAGE_VERSION = "pkg_v1";

export type AgentPackageTool = {
  name: string;
  revision: string;
  schema_digest: string;
};

export type AgentPackage = {
  schema_version: "pkg_v1";
  package_id: string;
  version: string;
  manifest_digest: string;
  instructions_digest: string;
  skills: string[];
  tools: AgentPackageTool[];
  dependency_lock_digest: string;
  sbom_digest: string;
  sandbox_policy_digest: string;
  network_policy_digest: string;
  secret_binding_refs: string[];
  model_requirements: string[];
  tests_digest: string;
  content_digest: string;
  contains_secret_values: boolean;
  contains_user_memory: boolean;
  contains_workspace_data: boolean;
  uses_latest_tag: boolean;
};

export type AgentPackageVerdict = {
  decision: "DENY" | "CONTRACT_OK";
  install: false;
  execute: false;
  merge_authorized: false;
  reasons: string[];
  advisory: true;
};

const REQUIRED = [
  "schema_version",
  "package_id",
  "version",
  "manifest_digest",
  "instructions_digest",
  "skills",
  "tools",
  "dependency_lock_digest",
  "sbom_digest",
  "sandbox_policy_digest",
  "network_policy_digest",
  "secret_binding_refs",
  "model_requirements",
  "tests_digest",
  "content_digest",
  "contains_secret_values",
  "contains_user_memory",
  "contains_workspace_data",
  "uses_latest_tag",
] as const;

const DIGEST = /^sha256:[A-Za-z0-9._:-]{7,}$/;

function deny(reasons: string[]): AgentPackageVerdict {
  return {
    decision: "DENY",
    install: false,
    execute: false,
    merge_authorized: false,
    reasons,
    advisory: true,
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function isLatest(value: string): boolean {
  return value.trim().toLowerCase() === "latest";
}

function isDigest(value: string): boolean {
  return DIGEST.test(value);
}

export function computePackageContentDigest(pkg: AgentPackage): string {
  const canonical = {
    package_id: pkg.package_id,
    version: pkg.version,
    manifest_digest: pkg.manifest_digest,
    instructions_digest: pkg.instructions_digest,
    skills: [...pkg.skills].sort(),
    tools: [...pkg.tools]
      .map((tool) => ({
        name: tool.name,
        revision: tool.revision,
        schema_digest: tool.schema_digest,
      }))
      .sort((left, right) => left.name.localeCompare(right.name)),
    dependency_lock_digest: pkg.dependency_lock_digest,
    sbom_digest: pkg.sbom_digest,
    sandbox_policy_digest: pkg.sandbox_policy_digest,
    network_policy_digest: pkg.network_policy_digest,
    secret_binding_refs: [...pkg.secret_binding_refs].sort(),
    model_requirements: [...pkg.model_requirements].sort(),
    tests_digest: pkg.tests_digest,
  };
  return `sha256:${createHash("sha256").update(JSON.stringify(canonical)).digest("hex")}`;
}

export function parseAgentPackage(raw: unknown): { pkg: AgentPackage } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "package must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of REQUIRED) {
    if (!(key in obj)) return { error: `missing ${key}` };
  }
  if (obj.schema_version !== AGENT_PACKAGE_VERSION) {
    return { error: "schema_version must be pkg_v1" };
  }
  if (!asString(obj.package_id) || !asString(obj.version)) {
    return { error: "package_id and version required" };
  }
  if (!Array.isArray(obj.skills) || !Array.isArray(obj.tools) || !Array.isArray(obj.secret_binding_refs)) {
    return { error: "skills, tools, and secret_binding_refs required" };
  }
  if (!Array.isArray(obj.model_requirements)) return { error: "model_requirements required" };
  for (const tool of obj.tools) {
    if (!tool || typeof tool !== "object" || Array.isArray(tool)) return { error: "tool invalid" };
    const row = tool as Record<string, unknown>;
    if (!asString(row.name) || !asString(row.revision) || !asString(row.schema_digest)) {
      return { error: "tool fields required" };
    }
  }
  for (const key of [
    "contains_secret_values",
    "contains_user_memory",
    "contains_workspace_data",
    "uses_latest_tag",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} must be boolean` };
  }
  return { pkg: obj as AgentPackage };
}

export function evaluateAgentPackage(pkg: AgentPackage): AgentPackageVerdict {
  const reasons: string[] = [];

  if (pkg.schema_version !== AGENT_PACKAGE_VERSION) {
    reasons.push("unknown package schema version");
  }
  if (pkg.uses_latest_tag || isLatest(pkg.version)) {
    reasons.push("latest tags are not a trust source");
  }
  if (pkg.contains_secret_values) reasons.push("secret values cannot ship inside a package");
  if (pkg.contains_user_memory) reasons.push("user memory cannot ship inside a package");
  if (pkg.contains_workspace_data) reasons.push("workspace data cannot ship inside a package");
  if (!isDigest(pkg.dependency_lock_digest)) reasons.push("dependency lock digest required");
  if (!isDigest(pkg.sbom_digest)) reasons.push("SBOM digest required");
  if (
    !isDigest(pkg.manifest_digest) ||
    !isDigest(pkg.instructions_digest) ||
    !isDigest(pkg.sandbox_policy_digest) ||
    !isDigest(pkg.network_policy_digest) ||
    !isDigest(pkg.tests_digest)
  ) {
    reasons.push("executable input digests required");
  }
  for (const tool of pkg.tools) {
    if (isLatest(tool.revision) || !tool.revision.trim()) {
      reasons.push("unpinned tool or MCP revision");
    }
    if (!isDigest(tool.schema_digest)) reasons.push("tool schema digest required");
  }
  for (const ref of pkg.secret_binding_refs) {
    if (!ref.startsWith("broker:") || ref.includes("=") || ref.includes("sk-")) {
      reasons.push("secret binding must be a reference, not a secret value");
    }
  }

  const expected = computePackageContentDigest(pkg);
  if (pkg.content_digest !== expected) {
    reasons.push("content digest does not cover executable inputs");
  }

  if (reasons.length > 0) {
    return deny(unique(["advisory package verdict cannot authorize install, execute, or merge", ...reasons]));
  }

  return {
    decision: "CONTRACT_OK",
    install: false,
    execute: false,
    merge_authorized: false,
    reasons: ["advisory package matched; product authorization unchanged"],
    advisory: true,
  };
}
