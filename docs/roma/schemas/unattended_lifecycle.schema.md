# Schema: unattended_lifecycle

**Schema ID:** `roma.schema.unattended_lifecycle`  
**Version:** `ul_v1`  
**Stage:** R1 advisory unattended lifecycle contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Evaluate a long-lived agent before unattended work. The agent keeps `ACTIVE` / `PAUSED` / `REVOKED`, an accountable owner, schedule/trigger policy, heartbeat/lease, kill switch, and a maximum run duration. This slice is advisory. It does not start a worker, restore PresenceProof, or change product authorization, merge, deploy, migrate, or publish.

## Advisory evaluation

1. Distinct owner, schedule policy, and trigger policy are required.
2. Memory cannot change permissions or become system instructions.
3. PresenceProof cannot be restored from a checkpoint.
4. `PAUSED`, `REVOKED`, or kill switch blocks new work. Revocation and kill revoke session credentials.
5. Unauthorized trigger, expired lease, stale heartbeat, or exceeded max run duration blocks continuation.
6. Unattended work requires previously authorized operations inside policy and budget.
7. An action that needs a new PresenceProof, or an unattended privileged action, → `WAITING_FOR_APPROVAL`.
8. `CONTRACT_OK` is not execution, merge, or release permission.

JSON Schema: `unattended_lifecycle.schema.json`. Fixture: `docs/roma/fixtures/unattended_lifecycle.active.json`. Evaluator: `apps/web/lib/roma/unattended-lifecycle.advisory.ts`.
