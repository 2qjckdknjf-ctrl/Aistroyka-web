import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  costPerVerifiedTask,
  evaluateEvalPromotion,
  parseFrozenEvalCorpus,
  type CandidateEvalRun,
  type FrozenEvalCorpus,
} from "./eval-corpus.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/eval_corpus.frozen-holdout.json");

function loadFixture(): FrozenEvalCorpus {
  const parsed = parseFrozenEvalCorpus(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.corpus;
}

function matchingRun(corpus: FrozenEvalCorpus, overrides: Partial<CandidateEvalRun> = {}): CandidateEvalRun {
  return {
    candidate_digest: "sha256:candidate-r1",
    expected_candidate_digest: "sha256:candidate-r1",
    verifier_digest: "sha256:verifier-r1",
    expected_verifier_digest: "sha256:verifier-r1",
    corpus_lineage_digest: corpus.lineage_digest,
    split_digest: corpus.split_digest,
    report_digest: "sha256:report-r1",
    expected_report_digest: "sha256:report-r1",
    sample_count: 3,
    holdout_remaining: 1,
    independent_review: true,
    rollback_ready: true,
    worker_saw_holdout_answers: false,
    verified_successes: 2,
    attempted_including_failures: 4,
    total_cost: 12,
    monitor_disagreement: false,
    deterministic_guard_pass: true,
    ...overrides,
  };
}

describe("ROMA-CORPUS-004 frozen eval corpus (advisory)", () => {
  it("parses the frozen holdout fixture", () => {
    const corpus = loadFixture();
    expect(corpus.items.some((item) => item.split === "holdout")).toBe(true);
    expect(corpus.min_sample).toBe(3);
  });

  it("allows advisory promotion only for a frozen matching run", () => {
    const corpus = loadFixture();
    const verdict = evaluateEvalPromotion(corpus, matchingRun(corpus));
    expect(verdict.may_promote).toBe(true);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.cost_per_verified).toBe(6);
  });

  it("blocks promotion when the candidate or verifier digest changes", () => {
    const corpus = loadFixture();
    expect(
      evaluateEvalPromotion(corpus, matchingRun(corpus, { candidate_digest: "sha256:candidate-r2" }))
        .may_promote
    ).toBe(false);
    expect(
      evaluateEvalPromotion(corpus, matchingRun(corpus, { verifier_digest: "sha256:verifier-r2" })).may_promote
    ).toBe(false);
  });

  it("blocks promotion when holdout lineage overlaps train or eval", () => {
    const corpus = loadFixture();
    const overlapped: FrozenEvalCorpus = {
      ...corpus,
      items: corpus.items.map((item) =>
        item.item_id === "ITEM-HOLD-HIDDEN" ? { ...item, lineage_id: "LIN-OWN-PROJECT" } : item
      ),
    };
    const verdict = evaluateEvalPromotion(overlapped, matchingRun(overlapped));
    expect(verdict.may_promote).toBe(false);
    expect(verdict.reasons).toContain("overlapping lineage blocks promotion");
  });

  it("blocks promotion for a tampered report or depleted holdout", () => {
    const corpus = loadFixture();
    expect(
      evaluateEvalPromotion(corpus, matchingRun(corpus, { report_digest: "sha256:tampered-report" }))
        .reasons
    ).toContain("tampered report blocks promotion");
    expect(
      evaluateEvalPromotion(corpus, matchingRun(corpus, { holdout_remaining: 0 })).reasons
    ).toContain("depleted holdout blocks promotion");
  });

  it("blocks promotion when hidden holdout answers leak to a worker", () => {
    const corpus = loadFixture();
    const verdict = evaluateEvalPromotion(
      corpus,
      matchingRun(corpus, { worker_saw_holdout_answers: true })
    );
    expect(verdict.may_promote).toBe(false);
    expect(verdict.reasons).toContain("hidden holdout answers leaked to worker");
  });

  it("requires independent review and rollback readiness", () => {
    const corpus = loadFixture();
    expect(
      evaluateEvalPromotion(corpus, matchingRun(corpus, { independent_review: false })).may_promote
    ).toBe(false);
    expect(evaluateEvalPromotion(corpus, matchingRun(corpus, { rollback_ready: false })).may_promote).toBe(
      false
    );
  });

  it("does not let monitor disagreement bypass a failed deterministic guard", () => {
    const corpus = loadFixture();
    const verdict = evaluateEvalPromotion(
      corpus,
      matchingRun(corpus, { monitor_disagreement: true, deterministic_guard_pass: false })
    );
    expect(verdict.may_promote).toBe(false);
    expect(verdict.reasons).toContain("monitor disagreement cannot bypass deterministic guard");
  });

  it("marks cost per verified task unavailable when the verified denominator is zero", () => {
    expect(costPerVerifiedTask(12, 0)).toBe("unavailable");
    const corpus = loadFixture();
    const verdict = evaluateEvalPromotion(
      corpus,
      matchingRun(corpus, { verified_successes: 0, attempted_including_failures: 4, total_cost: 12 })
    );
    expect(verdict.cost_per_verified).toBe("unavailable");
    expect(verdict.may_promote).toBe(false);
  });
});
