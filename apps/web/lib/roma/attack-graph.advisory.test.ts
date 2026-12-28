import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ATTACK_GRAPH_VERSION,
  evaluateAttackGraph,
  parseAttackGraphRequest,
  type AttackGraphRequest,
} from "./attack-graph.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/attack_graph.complete.json");

function loadFixture(): AttackGraphRequest {
  const parsed = parseAttackGraphRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<AttackGraphRequest> = {}): AttackGraphRequest {
  return { ...loadFixture(), ...overrides };
}

describe("ROMA Attack Graph exploitable path (advisory)", () => {
  it("records a complete asset-permission-tool-egress path without authorizing merge", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(ATTACK_GRAPH_VERSION);
    const verdict = evaluateAttackGraph(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.exploitable_path).toBe(true);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("does not treat a CVE count or severity as an exploitable path", () => {
    const verdict = evaluateAttackGraph(
      request({
        cve_ids: ["CVE-2026-0001", "CVE-2026-0002"],
        severity: "critical",
        path: [],
      })
    );
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.exploitable_path).toBe(false);
    expect(verdict.reasons.join(" ")).toMatch(/CVE count/);
    expect(verdict.merge_authorized).toBe(false);
  });

  it("marks a path missing permission, tool, or egress as incomplete", () => {
    const parsed = loadFixture();
    const withoutEgress = evaluateAttackGraph(
      request({ path: parsed.path.filter((hop) => hop.kind !== "egress") })
    );
    expect(withoutEgress.decision).toBe("INCOMPLETE");
    expect(withoutEgress.exploitable_path).toBe(false);
    expect(withoutEgress.reasons.join(" ")).toMatch(/egress/);
  });

  it("keeps an unknown hop unknown and denies a tenant mismatch", () => {
    const parsed = loadFixture();
    const unknownHop = evaluateAttackGraph(
      request({
        path: parsed.path.map((hop) =>
          hop.kind === "tool" ? { ...hop, status: "UNKNOWN" as const } : hop
        ),
      })
    );
    expect(unknownHop.decision).toBe("UNKNOWN");
    expect(unknownHop.exploitable_path).toBe(false);
    expect(evaluateAttackGraph(request({ tenant_id: "tenant-b" })).decision).toBe("DENY");
  });
});
