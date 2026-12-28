# Schema: delta_context (GROW-OBSERVER-003 / GROW-BUDGET-001)

**Schema ID:** `roma.schema.delta_context`  
**Version:** `dc_v1`  
**Stage:** R1 advisory delta-context contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Evaluate a `ProjectStateSnapshot` plus event delta before any incremental context update. Missing sequence, stale snapshot, or changed permissions require scoped reconciliation. This slice is advisory. It does not start a worker, apply a cache write, or authorize a paid call.

## Required snapshot bindings

`state_version`, `state_hash`, `baseline_sha`, `source_sequence`, permissions/policy/corpus digests, and a cache namespace split by tenant, project, and role.

## Advisory evaluation

1. Cross-tenant, cross-project, or cross-role cache namespace → `DENY`.
2. Revoke or delete invalidates sensitive cache → `DENY`.
3. Poisoned delta, unknown usage, budget exhaustion, or skipped verification → `DENY`.
4. Duplicate event → `NOOP`; no second update.
5. Lost/out-of-order sequence, stale snapshot, changed grants, or broken checkpoint lineage → `RECONCILE`.
6. `CONTRACT_OK` is not execution, cache mutation, or payment permission.

JSON Schema: `delta_context.schema.json`. Fixture: `docs/roma/fixtures/delta_context.snapshot.json`. Evaluator: `apps/web/lib/roma/delta-context.advisory.ts`.
