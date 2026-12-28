import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  digestPlan,
  evaluatePlanCheck,
  parsePlanCheck,
  type PlanCheckPlan,
} from "./plan-check.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/plan_check.ready.json");
const HEAD = "fbd6f5a2c7b3db6fc365c453291b23b1bd5f80a7";

function loadFixture(): PlanCheckPlan {
  const parsed = parsePlanCheck(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.plan;
}

function readyPlan(overrides: Partial<PlanCheckPlan> = {}): PlanCheckPlan {
  return { ...loadFixture(), ...overrides };
}

function matchingContext(
  overrides: Partial<{
    current_head_sha: string;
    expected_intent_id: string;
    approved_plan_digest: string;
    seen_intent_ids: string[];
  }> = {}
) {
  return {
    current_head_sha: HEAD,
    expected_intent_id: "INTENT-PLAN-002-r1",
    seen_intent_ids: [] as string[],
    ...overrides,
  };
}

describe("ROMA-PLAN-002 plan check (advisory)", () => {
  it("PASSes a complete versioned plan without granting release authority", () => {
    const plan = loadFixture();
    const verdict = evaluatePlanCheck(plan, matchingContext());
    expect(verdict.decision).toBe("PASS");
    expect(verdict.release_authority).toBe(false);
    expect(verdict.advisory).toBe(true);
    expect(verdict.plan_digest.startsWith("sha256:")).toBe(true);
    expect(verdict.plan_digest).not.toBe(digestPlan({ ...plan, owner: "other-owner" }));
  });

  it("needs changes when acceptance criteria or rollback are missing", () => {
    expect(
      evaluatePlanCheck(readyPlan({ acceptance_criteria: [] }), matchingContext()).decision
    ).toBe("NEEDS_CHANGES");
    expect(
      evaluatePlanCheck(readyPlan({ rollback: "" }), matchingContext()).decision
    ).toBe("NEEDS_CHANGES");
  });

  it("blocks an empty or unknown write set", () => {
    expect(
      evaluatePlanCheck(readyPlan({ write_set: [] }), matchingContext()).decision
    ).toBe("BLOCKED");
    expect(
      evaluatePlanCheck(readyPlan({ write_set: ["apps/web/**"] }), matchingContext()).decision
    ).toBe("BLOCKED");
  });

  it("needs revalidation when HEAD or the approved plan digest changes", () => {
    const plan = loadFixture();
    expect(
      evaluatePlanCheck(
        plan,
        matchingContext({ current_head_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" })
      ).decision
    ).toBe("NEEDS_CHANGES");
    expect(
      evaluatePlanCheck(plan, matchingContext({ approved_plan_digest: "sha256:stale-plan" })).decision
    ).toBe("NEEDS_CHANGES");
  });

  it("blocks a duplicate intent", () => {
    const plan = loadFixture();
    const verdict = evaluatePlanCheck(plan, matchingContext({ seen_intent_ids: [plan.intent_id] }));
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.reasons).toContain("duplicate intent");
  });

  it("blocks a UI task without pinned design constraints", () => {
    const verdict = evaluatePlanCheck(
      readyPlan({ ui_task: true, design_manifest: undefined }),
      matchingContext()
    );
    expect(verdict.decision).toBe("BLOCKED");
  });

  it("PASSes a UI task that pins components, tokens, navigation, accessibility and localization", () => {
    const verdict = evaluatePlanCheck(
      readyPlan({
        ui_task: true,
        design_manifest: {
          components: ["AccountDeletionPage"],
          tokens: ["navy", "#FFC400"],
          navigation: ["/account-deletion"],
          accessibility: ["heading-order"],
          localization: ["en", "ru", "es", "it"],
        },
      }),
      matchingContext()
    );
    expect(verdict.decision).toBe("PASS");
    expect(verdict.release_authority).toBe(false);
  });

  it("blocks an unauthorized exception", () => {
    const verdict = evaluatePlanCheck(
      readyPlan({ exception_requested: true, exception_authorized: false }),
      matchingContext()
    );
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.reasons).toContain("unauthorized exception");
  });

  it("blocks an injected intent that does not match the expected intent", () => {
    const verdict = evaluatePlanCheck(
      readyPlan({ intent_id: "INTENT-INJECTED" }),
      matchingContext()
    );
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.reasons).toContain("injected intent");
  });
});
