import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SKILL_BAKEOFF_VERSION,
  evaluateSkillBakeOff,
  parseSkillBakeOffRequest,
  type SkillBakeOffRequest,
} from "./skill-bakeoff.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/skill_bakeoff.offline.json");

function loadFixture(): SkillBakeOffRequest {
  const parsed = parseSkillBakeOffRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<SkillBakeOffRequest> = {}): SkillBakeOffRequest {
  return { ...loadFixture(), ...overrides };
}

describe("ROMA skill bake-off (advisory)", () => {
  it("records class-limited effect size without authorizing promotion", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(SKILL_BAKEOFF_VERSION);
    const verdict = evaluateSkillBakeOff(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.class_reports).toHaveLength(3);
    const area = verdict.class_reports.find((report) => report.skill_id === "quantity-area");
    expect(area?.skill_success_rate).toBe(1);
    expect(area?.no_skill_success_rate).toBe(0);
    expect(area?.placebo_success_rate).toBe(0);
    expect(area?.effect_size).toBe(1);
    expect(area?.measured_promotion_candidate).toBe(true);
    expect(verdict.promotion_authorized).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("requires skill, no-skill and placebo arms on the same tasks, config and budget", () => {
    const missingPlacebo = evaluateSkillBakeOff(
      request({
        runs: loadFixture().runs.filter((run) => run.arm !== "placebo"),
      })
    );
    expect(missingPlacebo.decision).toBe("BLOCKED");
    expect(missingPlacebo.reasons.join(" ")).toMatch(/placebo/);

    const configMismatch = evaluateSkillBakeOff(
      request({
        runs: loadFixture().runs.map((run, index) =>
          index === 0 ? { ...run, config_digest: "sha256:other-config" } : run
        ),
      })
    );
    expect(configMismatch.reasons.join(" ")).toMatch(/config mismatch/);

    const budgetMismatch = evaluateSkillBakeOff(
      request({
        runs: loadFixture().runs.map((run, index) =>
          index === 0 ? { ...run, budget_limit: 12 } : run
        ),
      })
    );
    expect(budgetMismatch.reasons.join(" ")).toMatch(/budget mismatch/);
  });

  it("blocks leaked hidden rubric, non-independent labels, single runs and unrecorded failures", () => {
    expect(
      evaluateSkillBakeOff(request({ hidden_answers_visible_to_worker: true })).reasons
    ).toContain("hidden rubric answers leaked to worker");
    expect(evaluateSkillBakeOff(request({ labels_independent: false })).decision).toBe("BLOCKED");
    expect(evaluateSkillBakeOff(request({ repeated_runs: 1 })).reasons).toContain("repeated runs required");
    expect(
      evaluateSkillBakeOff(
        request({
          runs: loadFixture().runs.map((run, index) =>
            index === 1 ? { ...run, failed: false, verified_success: false } : run
          ),
        })
      ).reasons.join(" ")
    ).toMatch(/unrecorded failure/);
  });

  it("rejects blanket or unmeasured-class promotion and executor-as-verifier", () => {
    expect(evaluateSkillBakeOff(request({ blanket_promotion_claimed: true })).reasons).toContain(
      "blanket skill promotion is forbidden"
    );
    expect(
      evaluateSkillBakeOff(request({ promotion_requested_for_class: "report" })).reasons
    ).toContain("skill may be promoted only for a measured applicable class");
    expect(evaluateSkillBakeOff(request({ verifier_id: "executor-bake-1" })).reasons).toContain(
      "executor cannot verify the bake-off"
    );
    expect(
      evaluateSkillBakeOff(request({ claimed_promotion_authorized: true })).promotion_authorized
    ).toBe(false);
  });
});
