# Schema: eval_corpus (ROMA-CORPUS-004)

**Schema ID:** `roma.schema.eval_corpus`  
**Version:** `ec_v1`  
**Stage:** R1 advisory promotion contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Freeze corpus lineage, split, digest, rubric, threshold, sample sufficiency, and hidden holdout before a candidate run. Promotion stays advisory. It does not authorize merge, deploy, model switching, or product authorization changes.

## Required root fields

| Field | Meaning |
|---|---|
| `lineage_digest` | Frozen corpus lineage |
| `split_digest` | Frozen train/eval/holdout split |
| `rubric_version` | Frozen scoring rubric |
| `threshold` | Frozen acceptance threshold |
| `min_sample` | Minimum evaluated sample |
| `holdout_answer_digest` | Hidden-answer digest withheld from workers |
| `items` | Lineage-bound train/eval/holdout items |

## Advisory evaluation

1. Overlapping lineage between holdout and train/eval blocks promotion.
2. Changed candidate or verifier digest blocks promotion.
3. Tampered report digest blocks promotion.
4. Depleted holdout or insufficient sample blocks promotion.
5. Worker exposure to hidden holdout answers blocks promotion.
6. Independent review and rollback readiness are required.
7. Monitor disagreement cannot bypass a failed deterministic guard.
8. Cost per verified task includes failed and retried attempts. A zero verified denominator is `unavailable`, never `0`.
9. Advisory promotion is not merge authority.
10. Record task, skill and provider versions on every candidate run.
11. Measure coverage, false acceptance, abstention and worst-risk false acceptance from labeled counts. A zero denominator is `unavailable`, never `0`.
12. Universal abstention cannot win verified-success promotion. Missing versions or an unlabeled worst-risk slice block promotion.
13. Frozen `threshold` is an acceptance floor. Measured false acceptance or worst-risk false acceptance above `1 - threshold` blocks promotion. Advisory promotion is still not merge authority.

JSON Schema: `eval_corpus.schema.json`. Fixture: `docs/roma/fixtures/eval_corpus.frozen-holdout.json`.
