# Schema: model_arena (GROW-MODEL-ARENA-001)

**Schema ID:** `roma.schema.model_arena`  
**Version:** `ma_v1`  
**Stage:** R1 advisory offline contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Compare confirmed registry model/runtime candidates on the same pinned tasks, context, acceptance criteria, permissions, and budget. This slice is offline and advisory. It does not switch defaults, promote a model, or authorize a paid call.

## Evaluation rules

1. Candidates must use the same pinned task set, repo SHA, dataset, config, context, acceptance criteria, permissions, currency, and conversion date.
2. Holdout tasks stay out of tuning and scored runs.
3. Each scored task requires repeated runs. Cold and cache runs are recorded separately.
4. Failure, retry, and verification costs are included. Token and cache-token usage are reported separately from cost. Incomplete audit trace stays in the denominator and is excluded from the verified numerator.
5. Unknown price is marked and is not treated as zero.
6. Zero verified successes make cost per result `unavailable`.
7. An unconfirmed model id, executor-as-verifier, pin mismatch, or budget overrun denies the comparison.
8. Public leaderboard score is shortlist evidence only.
9. `CONTRACT_OK` is not promotion or default-switch authority.

Evaluator: `apps/web/lib/roma/model-arena.advisory.ts`. Fixture: `docs/roma/fixtures/model_arena.offline.json`.
