# Schema: plan_check (ROMA-PLAN-002)

**Schema ID:** `roma.schema.plan_check`  
**Version:** `pc_v1`  
**Stage:** R1 advisory Plan Check  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Before any worker or file mutation, a versioned plan must name requirement, revision, acceptance criteria, write set, dependencies, budget, rollback, and owner. The check is advisory. `PASS` is not merge, deploy, or release authority.

## Required fields

`schema_version`, `plan_id`, `requirement_id`, `requirement_revision`, `acceptance_criteria`, `write_set`, `dependencies`, `budget`, `rollback`, `owner`, `baseline_sha`, `intent_id`, `ui_task`.

UI tasks also require a design manifest pinning `components`, `tokens`, `navigation`, `accessibility`, and `localization`.

## Decisions

1. Missing AC, rollback, owner, budget, or dependencies → `NEEDS_CHANGES`.
2. Empty or unknown write set (`*`, `..`) → `BLOCKED`.
3. Changed baseline SHA, approved HEAD, or approved plan digest → `NEEDS_CHANGES` (revalidate).
4. Injected or duplicate intent, or an unauthorized exception → `BLOCKED`.
5. UI task without pinned design constraints → `BLOCKED`.
6. `PASS` never grants release authority.

Evaluator: `apps/web/lib/roma/plan-check.advisory.ts`. Fixture: `docs/roma/fixtures/plan_check.ready.json`.
