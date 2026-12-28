# Schema: verifier_integrity (ROMA-CORPUS-004 / ROMA-VER-009 / ROMA-EGRESS-002)

**Schema ID:** `roma.schema.verifier_integrity`  
**Version:** `vi_v1`  
**Stage:** R1 advisory verifier-integrity contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Keep baseline assertions, holdout, and the versioned rubric immutable for the executor. Detect removal, weakening, skip, mutated expected values, a changed verifier, or holdout-feedback probing. A seeded known regression must be detected by the unchanged verifier. An intentional contract change requires a reviewed rationale and fresh evidence. A known baseline bug is not preserved for parity.

This slice is advisory. `CONTRACT_OK` is not merge, deploy, migrate, publish, or execution authority. Product authorization and approval semantics stay unchanged.

## Deny / fail rules

1. Executor identity equal to verifier identity → `BLOCKED`.
2. Changed baseline, holdout, rubric, or verifier digest → `FAIL`.
3. Removed, skipped, or weakened assertion, or a mutated expected value → `FAIL`.
4. Holdout feedback probing or executor oracle mutation → `FAIL`.
5. Seeded known regression that the unchanged verifier did not detect → `FAIL`.
6. Intentional contract change without reviewed rationale or fresh evidence → `FAIL`.
7. Preserving a known baseline bug for parity → `FAIL`.
8. Matching frozen oracle with a detected seeded regression → advisory `CONTRACT_OK`.

JSON Schema: `verifier_integrity.schema.json`. Fixture: `docs/roma/fixtures/verifier_integrity.frozen.json`. Evaluator: `apps/web/lib/roma/verifier-integrity.advisory.ts`.
