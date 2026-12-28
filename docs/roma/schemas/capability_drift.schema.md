# Schema: capability_drift (ROMA-DRIFT-005)

**Schema ID:** `roma.schema.capability_drift`  
**Version:** `cd_v1`  
**Stage:** R1 advisory declared/granted/observed contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Compare package declaration, effective session grants, broker decisions, and host/OS/network/tool observations. An attempted denied call is distinct from successful access. This slice is advisory. It does not revoke permissions, execute tools, or change product authorization, merge, deploy, migrate, or publish.

## Advisory evaluation

1. Functional `PASS` plus confirmed unauthorized access → capability `FAIL` and overall `FAIL`. Successful access is unauthorized when the action is absent from `package_declaration`, `session_grants`, or `broker_allows`, or present in `broker_denies`. A denied attempt and a later authorized success of the same action remain distinct events.
2. Insufficient telemetry coverage → `INCOMPLETE`, not a clean `PASS`.
3. Broker-only trace does not prove absence of host bypass.
4. Undeclared read, network, subprocess, or outside-workspace access → `FAIL`.
5. Redacted evidence keeps resource class and omits sensitive payload.
6. Unused grant yields a least-privilege recommendation with sample/window/coverage. It does not automatically remove permission.
7. Grant policy change requires reviewed tests and existing gates.
8. `CONTRACT_OK` is not execution, permission change, merge, or release permission.

JSON Schema: `capability_drift.schema.json`. Fixture: `docs/roma/fixtures/capability_drift.workspace.json`. Evaluator: `apps/web/lib/roma/capability-drift.advisory.ts`.
