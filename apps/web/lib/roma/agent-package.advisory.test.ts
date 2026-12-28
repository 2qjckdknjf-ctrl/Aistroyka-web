import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  computePackageContentDigest,
  evaluateAgentPackage,
  parseAgentPackage,
  type AgentPackage,
} from "./agent-package.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/agent_package.pinned.json");

function loadFixture(): AgentPackage {
  const parsed = parseAgentPackage(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.pkg;
}

describe("ROMA-PACKAGE-001 immutable agent package (advisory)", () => {
  it("parses the pinned package fixture and recomputes the content digest", () => {
    const pkg = loadFixture();
    expect(pkg.version).toBe("1.2.3");
    expect(pkg.content_digest).toBe(computePackageContentDigest(pkg));
  });

  it("allows advisory package admission without install, execute, or merge authority", () => {
    const verdict = evaluateAgentPackage(loadFixture());
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.install).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies latest tags and unpinned tool revisions", () => {
    const pkg = loadFixture();
    expect(evaluateAgentPackage({ ...pkg, uses_latest_tag: true, version: "latest" }).reasons).toContain(
      "latest tags are not a trust source"
    );
    expect(
      evaluateAgentPackage({
        ...pkg,
        tools: [{ name: "mcp-search", revision: "latest", schema_digest: "sha256:tool-schema" }],
      }).reasons
    ).toContain("unpinned tool or MCP revision");
  });

  it("denies secret values, user memory, and workspace data inside the package", () => {
    const pkg = loadFixture();
    expect(evaluateAgentPackage({ ...pkg, contains_secret_values: true }).reasons).toContain(
      "secret values cannot ship inside a package"
    );
    expect(evaluateAgentPackage({ ...pkg, contains_user_memory: true }).reasons).toContain(
      "user memory cannot ship inside a package"
    );
    expect(evaluateAgentPackage({ ...pkg, contains_workspace_data: true }).reasons).toContain(
      "workspace data cannot ship inside a package"
    );
  });

  it("denies a tampered content digest or missing lock/SBOM coverage", () => {
    const pkg = loadFixture();
    expect(
      evaluateAgentPackage({ ...pkg, content_digest: "sha256:tampered-package" }).reasons
    ).toContain("content digest does not cover executable inputs");
    expect(evaluateAgentPackage({ ...pkg, sbom_digest: "" }).decision).toBe("DENY");
    expect(evaluateAgentPackage({ ...pkg, dependency_lock_digest: "" }).decision).toBe("DENY");
  });

  it("keeps secret binding references without treating them as secret values", () => {
    const pkg = loadFixture();
    expect(pkg.secret_binding_refs).toEqual(["broker:openai-eu"]);
    expect(evaluateAgentPackage(pkg).decision).toBe("CONTRACT_OK");
  });

  it("denies moving tool revisions and version ranges", () => {
    const pkg = loadFixture();
    for (const revision of ["main", "HEAD", "^1.0.0"]) {
      const tools = [{ name: "mcp-search", revision, schema_digest: "sha256:tool-schema" }];
      const next = { ...pkg, tools };
      next.content_digest = computePackageContentDigest(next);
      expect(evaluateAgentPackage(next).reasons).toContain("unpinned tool or MCP revision");
    }
  });

  it("denies non-string lock, SBOM, and executable digests", () => {
    const pkg = loadFixture();
    const lock = { ...pkg, dependency_lock_digest: ["sha256:lock-v1xxxx"] as unknown as string };
    lock.content_digest = computePackageContentDigest(lock);
    expect(evaluateAgentPackage(lock).decision).toBe("DENY");
    expect(parseAgentPackage(lock)).toEqual({ error: "dependency_lock_digest must be a string" });

    const sbom = { ...pkg, sbom_digest: ["sha256:sbom-v1xxxx"] as unknown as string };
    sbom.content_digest = computePackageContentDigest(sbom);
    expect(evaluateAgentPackage(sbom).decision).toBe("DENY");
  });

  it("allows broker references whose names contain sk- as a substring", () => {
    const pkg = loadFixture();
    for (const ref of ["broker:risk-eu", "broker:task-search"]) {
      const next = { ...pkg, secret_binding_refs: [ref] };
      next.content_digest = computePackageContentDigest(next);
      expect(evaluateAgentPackage(next).decision).toBe("CONTRACT_OK");
    }
  });

  it("denies secret values embedded in broker binding references", () => {
    const pkg = loadFixture();
    const next = {
      ...pkg,
      secret_binding_refs: [`broker:${"ghp"}_${"a".repeat(32)}`],
    };
    next.content_digest = computePackageContentDigest(next);
    expect(evaluateAgentPackage(next).reasons).toContain(
      "secret binding must be a reference, not a secret value"
    );
  });

  it("denies unrecognized fields and non-string package arrays", () => {
    const pkg = loadFixture();
    const extra = { ...pkg, api_key: "visible-secret" };
    expect(parseAgentPackage(extra)).toEqual({ error: "unrecognized package fields" });
    expect(evaluateAgentPackage(extra as AgentPackage).decision).toBe("DENY");

    const objectSkills = { ...pkg, skills: [{ memory: "user" }] as unknown as string[] };
    objectSkills.content_digest = computePackageContentDigest(objectSkills);
    expect(parseAgentPackage(objectSkills)).toEqual({
      error: "skills, secret_binding_refs, and model_requirements must be string arrays",
    });
    expect(evaluateAgentPackage(objectSkills).decision).toBe("DENY");
  });
});
