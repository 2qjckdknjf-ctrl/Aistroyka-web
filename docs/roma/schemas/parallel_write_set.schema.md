# Schema: parallel_write_set (ROMA-PAR-001)

**Schema ID:** `roma.schema.parallel_write_set`  
**Version:** `par_v1`  
**Stage:** R1 advisory write-set contract; parallel execution remains LATER  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Describe coordinator checks for independent write sets, isolated workspaces, identity, session, package, policy, and budget. This slice is advisory. It does not start workers, enable autonomous parallel execution, or authorize merge.

## Advisory evaluation

1. Each worker needs its own identity, session, workspace, package digest, policy digest, and budget.
2. Overlapping write sets deny parallel admission. Write-set entries must be non-empty path strings.
3. Shared workspace, identity, session, or budget denies admission.
4. Dependent tasks cannot run in parallel.
5. Cancelled, failed, or incomplete work cannot be marked `DONE`.
6. A separate integration check must verify the combined result.
7. `CONTRACT_OK` never starts workers.

JSON Schema: `parallel_write_set.schema.json`. Fixture: `docs/roma/fixtures/parallel_write_set.independent.json`.
