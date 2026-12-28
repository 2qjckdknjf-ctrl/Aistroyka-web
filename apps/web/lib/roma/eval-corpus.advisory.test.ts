import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  costPerVerifiedTask,
  evaluateEvalPromotion,
  measureEvalRun,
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
    task_version: "task-r1",
    skill_version: "skill-r1",
    provider_version: "provider-r1",
    labeled_cases: 4,
    answered_cases: 3,
    abstained_cases: 1,
    false_acceptances: 0,
    false_refusals: 0,
    correct_abstentions: 1,
    false_abstentions: 0,
    worst_risk_slice: "CRITICAL",
    worst_risk_labeled: 1,
    worst_risk_false_acceptances: 0,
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
    expect(verdict.coverage).toBe(0.75);
    expect(verdict.false_acceptance).toBe(0);
    expect(verdict.abstention).toBe(0.25);
    expect(verdict.worst_risk_false_acceptance).toBe(0);
    expect(verdict.task_version).toBe("task-r1");
    expect(verdict.skill_version).toBe("skill-r1");
    expect(verdict.provider_version).toBe("provider-r1");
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

  it("blocks promotion when task, skill or provider version is missing", () => {
    const corpus = loadFixture();
    expect(evaluateEvalPromotion(corpus, matchingRun(corpus, { task_version: "" })).may_promote).toBe(
      false
    );
    expect(evaluateEvalPromotion(corpus, matchingRun(corpus, { skill_version: "  " })).reasons).toContain(
      "task, skill and provider versions required"
    );
    expect(
      evaluateEvalPromotion(corpus, matchingRun(corpus, { provider_version: "" })).may_promote
    ).toBe(false);
  });

  it("marks coverage unavailable and blocks promotion when the labeled denominator is zero", () => {
    const corpus = loadFixture();
    const verdict = evaluateEvalPromotion(
      corpus,
      matchingRun(corpus, {
        labeled_cases: 0,
        answered_cases: 0,
        abstained_cases: 0,
        correct_abstentions: 0,
        worst_risk_labeled: 0,
      })
    );
    expect(verdict.coverage).toBe("unavailable");
    expect(verdict.false_acceptance).toBe("unavailable");
    expect(verdict.abstention).toBe("unavailable");
    expect(verdict.may_promote).toBe(false);
  });

  it("does not let universal abstention win verified-success promotion", () => {
    const corpus = loadFixture();
    const verdict = evaluateEvalPromotion(
      corpus,
      matchingRun(corpus, {
        labeled_cases: 4,
        answered_cases: 0,
        abstained_cases: 4,
        correct_abstentions: 4,
        false_abstentions: 0,
        false_acceptances: 0,
        verified_successes: 4,
        attempted_including_failures: 4,
      })
    );
    expect(verdict.coverage).toBe(0);
    expect(verdict.false_acceptance).toBe("unavailable");
    expect(verdict.abstention).toBe(1);
    expect(verdict.may_promote).toBe(false);
    expect(verdict.reasons).toContain("universal abstention cannot win verified-success promotion");
  });

  it("requires a labeled worst-risk slice and measures its false acceptance", () => {
    const corpus = loadFixture();
    const missing = evaluateEvalPromotion(corpus, matchingRun(corpus, { worst_risk_slice: "" }));
    expect(missing.may_promote).toBe(false);
    expect(missing.worst_risk_false_acceptance).toBe("unavailable");
    const measured = evaluateEvalPromotion(
      corpus,
      matchingRun(corpus, { worst_risk_false_acceptances: 1, false_acceptances: 1 })
    );
    expect(measured.worst_risk_false_acceptance).toBe(1);
    expect(measured.false_acceptance).toBe(1 / 3);
    expect(
      measureEvalRun(
        matchingRun(corpus, { labeled_cases: 0, answered_cases: 0, abstained_cases: 0 })
      ).coverage
    ).toBe("unavailable");
  });

  it("blocks promotion when false acceptance exceeds the frozen threshold error budget", () => {
    const corpus = loadFixture();
    expect(corpus.threshold).toBe(0.9);
    const verdict = evaluateEvalPromotion(
      corpus,
      matchingRun(corpus, { false_acceptances: 1, worst_risk_false_acceptances: 0 })
    );
    expect(verdict.false_acceptance).toBe(1 / 3);
    expect(verdict.may_promote).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.reasons).toContain("false acceptance exceeds frozen threshold");
  });

  it("blocks promotion when worst-risk false acceptance exceeds the frozen threshold", () => {
    const corpus = loadFixture();
    const verdict = evaluateEvalPromotion(
      corpus,
      matchingRun(corpus, { false_acceptances: 1, worst_risk_false_acceptances: 1 })
    );
    expect(verdict.worst_risk_false_acceptance).toBe(1);
    expect(verdict.may_promote).toBe(false);
    expect(verdict.reasons).toContain("worst-risk false acceptance exceeds frozen threshold");
  });
});
