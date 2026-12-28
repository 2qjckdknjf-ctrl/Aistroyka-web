# Schema: scheduler_dag (GROW-SCHEDULER-004)

**Schema ID:** `roma.schema.scheduler_dag`  
**Version:** `sch_v1`  
**Stage:** R1 advisory scheduler contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Event-driven Task DAG after GROW-OBSERVER-003: durable states, dependencies, write sets, lease occupancy, and an aggregate budget. `WAITING_CI` and `WAITING_APPROVAL` release the single worker for an independent authorized task. A CI or approval event returns the waiting task to `READY`; it does not mark `DONE` or authorize merge. This slice is advisory. It does not start a worker, change product authorization, or permit deploy, migrate, or publish.

## Deny / block

1. Unauthorized task, worker mismatch, or invalid contract → `DENY`.
2. Occupied worker on a `RUNNING` task, unmet dependency, or exhausted aggregate budget → `BLOCKED`. `WAITING_APPROVAL` does not occupy the worker.
3. Overlapping write sets → `DENY`.
4. `ci_passed` requeues `WAITING_CI` → `READY` only for the expected repo, current head SHA, current required-check set, and current run. Stale SHA, incomplete checks, superseded run, or replayed event do not close the task.
5. `approved` requeues `WAITING_APPROVAL` → `READY`. Both keep `merge_authorized: false`.
6. Changed DAG or policy revision after approval requires revalidation. Exhausted retries escalate.
7. `CONTRACT_OK` is not execution, merge, or release permission.

Evaluator: `apps/web/lib/roma/scheduler-dag.advisory.ts`. Fixture: `docs/roma/fixtures/scheduler_dag.waiting-ci.json`.
