# Schema: skill_bakeoff (GROW-MODEL-ARENA-001 / ROMA-CORPUS-004 / ROMA-CAP-001)

**Schema ID:** `roma.schema.skill_bakeoff`  
**Version:** `skill_bake_v1`  
**Stage:** R1 advisory skill-effectiveness contract  
**Parent:** [AI digest reconciliation](../AI_DIGEST_RECONCILIATION_2026-10-13.md)

## Purpose

Compare 3–5 existing skills against no-skill and placebo on the same frozen tasks, config, budget and independent hidden rubric. Record randomized order, repeated runs, all failures, uncertainty and cost. A skill may be a measured candidate only for an applicable class. Bake-off `CONTRACT_OK` never authorizes promotion, execution or merge.

## Block rules

1. Skill count outside 3–5 → `BLOCKED`.
2. Missing no-skill or placebo arm, config/budget/task/rubric mismatch → `BLOCKED`.
3. Hidden answers visible to a worker, non-independent labels or rubric → `BLOCKED`.
4. Single run, non-randomized order or unrecorded failure → `BLOCKED`.
5. Blanket promotion, unmeasured class, claimed promotion authorization, or executor-as-verifier → `BLOCKED`.
6. `promotion_authorized`, `execute` and `merge_authorized` stay false.

JSON Schema: `skill_bakeoff.schema.json`. Fixture: `docs/roma/fixtures/skill_bakeoff.offline.json`. Evaluator: `apps/web/lib/roma/skill-bakeoff.advisory.ts`.
