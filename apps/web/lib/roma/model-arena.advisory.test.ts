import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateModelArena,
  parseArenaEvalRequest,
  type ArenaEvalRequest,
} from "./model-arena.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/model_arena.offline.json");

function loadFixture(): ArenaEvalRequest {
  const parsed = parseArenaEvalRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("GROW-MODEL-ARENA-001 offline eval (advisory)", () => {
  it("compares confirmed candidates without authorizing promotion", () => {
    const result = evaluateModelArena(loadFixture());
    expect(result.decision).toBe("CONTRACT_OK");
    expect(result.promotion_authorized).toBe(false);
    expect(result.default_switch_authorized).toBe(false);
    expect(result.reports[0]?.total_cost).toBe(10);
    expect(result.reports[0]?.cost_per_verified_result).toBe(2.5);
    expect(result.reports[0]?.verified_success_rate).toBe(1);
    expect(result.reports[0]?.cold.runs).toBe(2);
    expect(result.reports[0]?.cache.runs).toBe(2);
    expect(result.reports[0]?.cold.cache_tokens).toBe(0);
    expect(result.reports[0]?.cache.cache_tokens).toBe(75);
    expect(result.reports[1]?.verified_successes).toBe(0);
    expect(result.reports[1]?.eligible_runs).toBe(4);
    expect(result.reports[1]?.verified_success_rate).toBe(0);
    expect(result.reports[1]?.cost_per_verified_result).toBe("unavailable");
    expect(result.reports[1]?.total_cost).toBe(14);
    expect(result.reasons).toContain("public leaderboard score is shortlist evidence only and cannot authorize promotion");
  });

  it("excludes incomplete audit traces from the verified numerator but keeps them in the denominator", () => {
    const request = loadFixture();
    request.candidates[0]!.runs[0]!.audit_complete = false;
    const result = evaluateModelArena(request);
    expect(result.decision).toBe("CONTRACT_OK");
    expect(result.reports[0]?.verified_successes).toBe(3);
    expect(result.reports[0]?.eligible_runs).toBe(4);
    expect(result.reports[0]?.verified_success_rate).toBe(0.75);
  });

  it("denies holdout use in tuning or scored runs", () => {
    const request = loadFixture();
    request.candidates[0]!.holdout_used_in_tuning = true;
    expect(evaluateModelArena(request).decision).toBe("DENY");
  });

  it("marks unknown price and does not treat it as zero", () => {
    const request = loadFixture();
    request.candidates[0]!.runs[0]!.cost_known = false;
    request.candidates[0]!.runs[0]!.cost = null;
    const result = evaluateModelArena(request);
    expect(result.decision).toBe("CONTRACT_OK");
    expect(result.reports[0]?.unknown_price).toBe(true);
    expect(result.reports[0]?.total_cost).toBe("unavailable");
    expect(result.reports[0]?.cost_per_verified_result).toBe("unavailable");
    expect(result.reasons).toContain("unknown price is marked and not treated as zero");
    expect(result.reports[0]?.verified_successes).toBeGreaterThan(0);
  });

  it("does not report zero verified successes when only the price is unknown", () => {
    const request = loadFixture();
    request.candidates[0]!.runs[0]!.cost_known = false;
    request.candidates[0]!.runs[0]!.cost = null;
    request.candidates[1]!.runs[1]!.audit_complete = true;
    request.candidates[1]!.runs[1]!.verified_success = true;
    request.candidates[1]!.runs[1]!.policy_violations = 0;
    const result = evaluateModelArena(request);
    expect(result.decision).toBe("CONTRACT_OK");
    expect(result.reports[0]?.verified_successes).toBeGreaterThan(0);
    expect(result.reports[1]?.verified_successes).toBeGreaterThan(0);
    expect(result.reports[0]?.unknown_price).toBe(true);
    expect(result.reasons).toContain("unknown price is marked and not treated as zero");
    expect(result.reasons).not.toContain("zero verified successes make cost per result unavailable");
  });

  it("denies when known spend already exceeds the budget even if a later price is unknown", () => {
    const request = loadFixture();
    request.candidates[0]!.runs[0]!.cost = 50;
    request.candidates[0]!.runs[1]!.cost_known = false;
    request.candidates[0]!.runs[1]!.cost = null;
    expect(evaluateModelArena(request).decision).toBe("DENY");
  });

  it("denies an unconfirmed model id and executor-as-verifier", () => {
    const unconfirmed = loadFixture();
    unconfirmed.candidates[0]!.registry_confirmed = false;
    expect(evaluateModelArena(unconfirmed).decision).toBe("DENY");
    const sameActor = loadFixture();
    sameActor.independent_verifier_id = sameActor.executor_id;
    expect(evaluateModelArena(sameActor).decision).toBe("DENY");
  });

  it("denies a mismatched task set, pin, and a missing cold/cache split", () => {
    const mismatch = loadFixture();
    mismatch.candidates[0]!.runs[1]!.task_id = "TASK-OTHER";
    expect(evaluateModelArena(mismatch).decision).toBe("DENY");
    const pin = loadFixture();
    pin.candidates[0]!.ac_digest = "sha256:other-ac";
    expect(evaluateModelArena(pin).decision).toBe("DENY");
    const noCache = loadFixture();
    noCache.candidates[0]!.runs = noCache.candidates[0]!.runs.filter((run) => run.kind === "cold");
    expect(evaluateModelArena(noCache).decision).toBe("DENY");
  });

  it("denies a single-run task and cache usage reported on a cold run", () => {
    const single = loadFixture();
    single.candidates[0]!.runs = single.candidates[0]!.runs.filter((run) => run.run_id !== "run-a-001-cache");
    expect(evaluateModelArena(single).decision).toBe("DENY");
    const mixed = loadFixture();
    mixed.candidates[0]!.runs[0]!.cache_tokens = 12;
    expect(evaluateModelArena(mixed).decision).toBe("DENY");
  });

  it("includes retry, verification, failure, and intervention costs in the candidate report", () => {
    const result = evaluateModelArena(loadFixture());
    expect(result.reports[0]?.rework).toBe(1);
    expect(result.reports[0]?.human_interventions).toBe(1);
    expect(result.reports[1]?.failures).toBe(3);
    expect(result.reports[1]?.incidents).toBe(2);
    expect(result.reports[1]?.policy_violations).toBe(1);
  });
});
