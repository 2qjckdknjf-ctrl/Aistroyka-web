# Schema: budget_ledger (GROW-BUDGET-001)

**Schema ID:** `roma.schema.budget_ledger`  
**Version:** `bl_v1`  
**Stage:** R1 advisory ledger contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Reserve then settle aggregate budget before any paid call. This slice is advisory. It does not authorize payment, provider spend, or skipped verification.

## Required fields

`schema_version`, `ledger_id`, `currency`, `period`, `limit` (number or `null` if unknown), `snapshot_id`, `revoked`, `reservations`, `charges`.

## Rules

1. Exhausted or unknown budget denies a new paid call.
2. Unknown charge remains pending, is never treated as zero, and blocks a new paid call.
3. Repeated charge id or sequence does not change totals.
4. Stale snapshot, concurrent over-reservation, or revoke denies a new reservation.
5. Optimization cannot skip mandatory verification.
6. `ALLOW` is not payment permission.

Evaluator: `apps/web/lib/roma/budget-ledger.advisory.ts`.
