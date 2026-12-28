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
});
