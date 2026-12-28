import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CONTEXT_RUNTIME_VERSION,
  evaluateContextRuntime,
  parseContextRuntimeRequest,
  type ContextRuntimeRequest,
} from "./context-runtime.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/context_runtime.current.json");

function loadFixture(): ContextRuntimeRequest {
  const parsed = parseContextRuntimeRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<ContextRuntimeRequest> = {}): ContextRuntimeRequest {
  return { ...loadFixture(), ...overrides };
}

describe("GROW-RETRIEVAL-011 / GROW-MEM-004 context runtime (advisory)", () => {
  it("projects current ACL-allowed fields without authorizing retrieval or merge", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(CONTEXT_RUNTIME_VERSION);
    const verdict = evaluateContextRuntime(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.projected_fields).toEqual(["path", "sha"]);
    expect(verdict.execute).toBe(false);
    expect(verdict.retrieve).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies ACL failures before output and invalidates stale or revoked sources", () => {
    const denied = evaluateContextRuntime(
      request({
        sources: loadFixture().sources.map((source, index) =>
          index === 0 ? { ...source, acl_allowed: false } : source
        ),
      })
    );
    expect(denied.decision).toBe("DENY");
    expect(denied.reasons.join(" ")).toMatch(/ACL denies context/);
    expect(denied.projected_fields).toEqual([]);

    const stale = evaluateContextRuntime(
      request({
        sources: loadFixture().sources.map((source, index) =>
          index === 1 ? { ...source, stale: true } : source
        ),
      })
    );
    expect(stale.decision).toBe("INVALIDATE");
  });

  it("denies fields outside the task-bound projection", () => {
    const verdict = evaluateContextRuntime(request({ requested_fields: ["path", "secret_value"] }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("field secret_value is outside the task-bound projection");
  });

  it("requires surfaced truncation and blocks lesson memory from overriding code or policy", () => {
    expect(
      evaluateContextRuntime(request({ truncated: true, truncation_surfaced: false })).reasons
    ).toContain("truncation must be surfaced");
    expect(
      evaluateContextRuntime(
        request({
          sources: loadFixture().sources.map((source) =>
            source.source_id === "code-auth" ? { ...source, payload_chars: 500 } : source
          ),
        })
      ).reasons
    ).toContain("context exceeds budget without truncation");
    expect(
      evaluateContextRuntime(request({ candidate_lesson_overrides_code: true })).reasons
    ).toContain("candidate lesson memory cannot override current code");
    expect(
      evaluateContextRuntime(request({ candidate_lesson_overrides_policy: true })).merge_authorized
    ).toBe(false);
  });
});
