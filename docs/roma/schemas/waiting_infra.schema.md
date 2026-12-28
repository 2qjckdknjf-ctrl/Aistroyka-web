# Schema: waiting_infra (GROW-OBSERVER-003 / GROW-SCHEDULER-004)

**Schema ID:** `roma.schema.waiting_infra`  
**Version:** `wi_v1`  
**Stage:** R1 advisory provider-aware waiting contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Classify a provider incident before a task is parked. A confirmed correlated incident becomes `WAITING_INFRASTRUCTURE`. An unproven status-page claim stays `UNKNOWN`. An actual failing test is not excused by the status page. Provider recovery requeues required checks and does not grant PASS or merge.

This slice is advisory. It does not start a worker, change product authorization, or authorize merge, deploy, migrate, or publish.

## Advisory evaluation

1. Unauthenticated source, tenant/SHA/digest/check mismatch → `DENY`.
2. Actual failing test → `FAILED`; status page cannot excuse it.
3. Confirmed correlated incident without a failing test → `WAITING_INFRASTRUCTURE`.
4. Unproven status-page claim → `UNKNOWN`.
5. Provider recovery from `WAITING_INFRASTRUCTURE` requeues required checks → `WAITING_CI`.
6. `pass`, `execute`, `worker_started`, and `merge_authorized` stay false.

JSON Schema: `waiting_infra.schema.json`. Fixture: `docs/roma/fixtures/waiting_infra.correlated.json`. Evaluator: `apps/web/lib/roma/waiting-infra.advisory.ts`.
