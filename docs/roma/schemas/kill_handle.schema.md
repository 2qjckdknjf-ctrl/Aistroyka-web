# Schema: kill_handle (Agent Kill Handle)

**Schema ID:** `roma.schema.kill_handle`  
**Version:** `kh_v1`  
**Stage:** R1 advisory pause/revoke/quarantine/kill contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Specify trusted runtime control for `pause`, `revoke`, `quarantine`, `kill`, `rotateCredentials`, and `preserveEvidence`. Control is independent of worker and model. This slice is advisory. It does not kill a worker, revoke live credentials, liquidate trades, or change product authorization, merge, deploy, migrate, or publish.

## Advisory evaluation

1. Worker or model cannot invoke kill control.
2. Pause, revoke, quarantine, and kill forbid new privileged actions even when fencing is active. Kill does not promise rollback of completed side effects.
3. Unresponsive or compromised worker, spawned subprocess, queued calls, stale/replayed grants, and missing fencing deny subsequent privileged actions. Stale or replayed grants do not block an operator stop request that starts no new privileged work.
4. Broker outage → `BLOCKED`.
5. In-flight external operation stays `UNKNOWN` until reconciliation.
6. Kill does not automatically liquidate or cancel trades.
7. Evidence is minimized and protected; retention/delete policy is preserved.
8. Shared credential rotation evaluates blast radius. Native per-agent token scope is not invented.
9. `CONTRACT_OK` is not kill, revoke, execution, merge, or release permission.

JSON Schema: `kill_handle.schema.json`. Fixture: `docs/roma/fixtures/kill_handle.pause.json`. Evaluator: `apps/web/lib/roma/kill-handle.advisory.ts`.
