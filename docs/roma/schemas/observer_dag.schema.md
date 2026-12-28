# Schema: observer_dag (GROW-OBSERVER-003 / GROW-SCHEDULER-004)

**Schema ID:** `roma.schema.observer_dag`  
**Version:** `od_v1`  
**Stage:** R1 advisory event and task-DAG contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Normalize observer events and advance the task DAG without starting a worker. `ACCEPT` is not authorization to run, merge, or mark `DONE`.

## Required event fields

`schema_version`, `event_id`, `source`, `tenant_id`, `commit_sha`, `check`, `occurred_at`, `digest`, `task_id`, `type`, `sequence`.

Task states: `READY` \| `RUNNING` \| `WAITING_CI` \| `WAITING_APPROVAL` \| `BLOCKED` \| `FAILED` \| `CANCELLED` \| `DONE`.

## Deny / reconcile / requeue

1. Untrusted, forged digest, source mismatch, check-name mismatch, tenant mismatch, stale SHA, stale/future timestamp, or out-of-order sequence → `DENY`.
2. Replayed `event_id` → `NOOP`; the state does not change.
3. `WAITING_CI` + `ci_passed` returns the task to `READY`. CI green is not `DONE` or merge.
4. Recovery requeues fresh checks, clears the previous lease, and advances the fence. It does not auto-`DONE` or merge. A restarted start with the pre-recovery fence is denied.
5. Unknown effect → `RECONCILE` before retry.
6. Revoke cancels the task. A conflicting write set → `BLOCKED`.
7. Stale lease/fence cannot authorize work.
8. `WAITING_APPROVAL` does not occupy a worker, authorize work, or mark `DONE`.
9. This R1 slice never sets `authorize_work` or `merge_or_done`.

Evaluator: `apps/web/lib/roma/observer-dag.advisory.ts`. Fixture: `docs/roma/fixtures/observer_event.enqueue.json`.
