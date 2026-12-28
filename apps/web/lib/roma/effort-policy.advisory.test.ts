import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateEffortAgainstEvidence,
  evaluateEffortPolicy,
  type EffortEvalInput,
  type EffortVerifier,
} from "./effort-policy.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const mixedAuthFixture = join(repoRoot, "docs/roma/fixtures/effort_policy.mixed-auth.json");

const independentVerifier: EffortVerifier = {
  identity: "reviewer-1",
  digest: "sha256:effort-reviewer",
  independent: true,
  same_as_executor: false,
  model: "review-model",
  provider: "review-provider",
};

function baseInput(overrides: Partial<EffortEvalInput> = {}): EffortEvalInput {
  return {
    policy_version: "effort_v1",
    environment: "local",
    executor: { identity: "executor-1", model: "exec-model", provider: "exec-provider" },
    verifier: independentVerifier,
    changes: [{ path: "docs/roma/ROMA_GLOSSARY.md", claimed_kind: "docs", surfaces: ["docs_copy"] }],
    ...overrides,
  };
}

describe("ROMA-EFFORT-002 verification depth (advisory)", () => {
  it("classifies ordinary docs copy as LIGHT and still requires CI and reviews", () => {
    const verdict = evaluateEffortPolicy(baseInput());
    expect(verdict.level).toBe("LIGHT");
    expect(verdict.required_ci).toBe(true);
    expect(verdict.required_reviews).toBe(true);
    expect(verdict.advisory).toBe(true);
  });

  it("classifies a bounded feature as STANDARD", () => {
    const verdict = evaluateEffortPolicy(
      baseInput({
        changes: [{ path: "apps/web/lib/dashboard/priority-actions.ts", surfaces: ["bounded_feature"] }],
      })
    );
    expect(verdict.level).toBe("STANDARD");
  });

  it("classifies auth, API, RLS, security and migration changes as HIGH", () => {
    for (const change of [
      { path: "apps/web/middleware.ts", surfaces: ["auth"] as const },
      { path: "apps/web/app/api/v1/projects/route.ts", surfaces: ["api"] as const },
      { path: "apps/web/supabase/migrations/rls.sql", surfaces: ["rls"] as const },
      { path: "apps/web/lib/security-headers.ts", surfaces: ["security"] as const },
      {
        path: "apps/web/supabase/migrations/20260620142136_stage2_1_accounts_foundation.sql",
        surfaces: ["migration"] as const,
      },
    ]) {
      expect(evaluateEffortPolicy(baseInput({ changes: [change] })).level).toBe("HIGH");
    }
  });

  it("uses the maximum required depth for a mixed change", () => {
    const verdict = evaluateEffortPolicy(
      baseInput({
        changes: [
          { path: "docs/roma/ROMA_GLOSSARY.md", surfaces: ["docs_copy"] },
          { path: "apps/web/middleware.ts", surfaces: ["auth"] },
        ],
      })
    );
    expect(verdict.level).toBe("HIGH");
    expect(verdict.rationale.some((reason) => reason.includes("maximum required depth"))).toBe(true);
  });

  it("does not let a rename hide an auth change", () => {
    const verdict = evaluateEffortPolicy(
      baseInput({
        changes: [
          {
            path: "apps/web/middleware.ts",
            claimed_kind: "rename",
          },
        ],
      })
    );
    expect(verdict.level).toBe("HIGH");
  });

  it("does not let a Markdown extension hide a policy change", () => {
    const verdict = evaluateEffortPolicy(
      baseInput({
        changes: [
          {
            path: "docs/security/authorization-policy.md",
            claimed_kind: "markdown",
          },
        ],
      })
    );
    expect(verdict.level).toBe("HIGH");
  });

  it("does not let a declared docs surface hide an auth path", () => {
    const verdict = evaluateEffortPolicy(
      baseInput({
        changes: [
          {
            path: "apps/web/middleware.ts",
            claimed_kind: "docs",
            surfaces: ["docs_copy"],
          },
        ],
      })
    );
    expect(verdict.level).toBe("HIGH");
  });

  it("escalates an unknown surface", () => {
    const verdict = evaluateEffortPolicy(
      baseInput({
        changes: [{ path: "unexpected/surface.bin", surfaces: ["unknown"] }],
      })
    );
    expect(verdict.level).toBe("HIGH");
    expect(verdict.rationale.some((reason) => reason.includes("unknown surface escalates"))).toBe(true);
  });

  it("classifies production infra and trading execution as CRITICAL", () => {
    expect(
      evaluateEffortPolicy(
        baseInput({
          environment: "production",
          changes: [{ path: "apps/web/wrangler.toml", surfaces: ["production_infra"] }],
        })
      ).level
    ).toBe("CRITICAL");
    expect(
      evaluateEffortPolicy(
        baseInput({
          changes: [{ path: "apps/trading/live-order.ts", surfaces: ["trading_execution"] }],
        })
      ).level
    ).toBe("CRITICAL");
  });

  it("escalates depth when a critical incident is open", () => {
    const verdict = evaluateEffortPolicy(
      baseInput({
        incident_history: { open_critical: true },
      })
    );
    expect(verdict.level).toBe("STANDARD");
  });

  it("classifies the mixed-auth fixture at HIGH despite a docs sibling and rename claim", () => {
    const fixture = JSON.parse(readFileSync(mixedAuthFixture, "utf8")) as EffortEvalInput;
    const verdict = evaluateEffortPolicy(fixture);
    expect(verdict.level).toBe("HIGH");
    expect(verdict.required_ci).toBe(true);
    expect(verdict.advisory).toBe(true);
  });

  it("rejects different model or provider as sole independence proof", () => {
    const verdict = evaluateEffortPolicy(
      baseInput({
        changes: [{ path: "apps/web/middleware.ts", surfaces: ["auth"] }],
        verifier: {
          identity: "executor-1",
          digest: "sha256:effort-reviewer",
          independent: true,
          same_as_executor: true,
          model: "other-model",
          provider: "other-provider",
        },
      })
    );
    expect(verdict.level).toBe("HIGH");
    expect(verdict.independent_verifier_required).toBe(true);
    expect(verdict.independence_ok).toBe(false);
    expect(verdict.rationale).toContain("different model or provider alone is insufficient independence");
    expect(verdict.required_ci).toBe(true);
    expect(verdict.required_reviews).toBe(true);
  });

  it("lets LIGHT receive advisory PASS only with current evidence and never authorizes merge", () => {
    const effort = evaluateEffortPolicy(baseInput());
    const verdict = evaluateEffortAgainstEvidence(effort, { status: "PASS" });
    expect(effort.level).toBe("LIGHT");
    expect(verdict.may_receive_advisory_pass).toBe(true);
    expect(verdict.merge_authorized).toBe(false);
  });

  it("does not let HIGH evidence PASS replace a missing independent verifier", () => {
    const effort = evaluateEffortPolicy(
      baseInput({
        changes: [{ path: "apps/web/middleware.ts", surfaces: ["auth"] }],
        verifier: {
          identity: "executor-1",
          digest: "sha256:effort-reviewer",
          independent: true,
          same_as_executor: true,
          model: "other-model",
          provider: "other-provider",
        },
      })
    );
    const verdict = evaluateEffortAgainstEvidence(effort, { status: "PASS" });
    expect(effort.level).toBe("HIGH");
    expect(verdict.may_receive_advisory_pass).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.reasons).toContain("required independent verifier is missing");
  });

  it("does not let LIGHT skip FAIL or STALE evidence", () => {
    const effort = evaluateEffortPolicy(baseInput());
    expect(evaluateEffortAgainstEvidence(effort, { status: "FAIL" }).may_receive_advisory_pass).toBe(
      false
    );
    expect(evaluateEffortAgainstEvidence(effort, { status: "STALE" }).may_receive_advisory_pass).toBe(
      false
    );
  });
});
