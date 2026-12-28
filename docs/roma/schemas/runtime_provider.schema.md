# Schema: runtime_provider (GROW-RUNTIME-002)

**Schema ID:** `roma.schema.runtime_provider`  
**Version:** `rt2_v1`  
**Stage:** R1 advisory provider-neutral runtime contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Declare local/cloud/CI runtime admission after ROMA-EXEC-001: platform/architecture, isolation class, egress/data residency, credential delivery, budget/TTL, checkpoint hygiene, resume revalidation and lease fencing. This slice is advisory. It does not start a worker, grant execution credentials, or change product authorization, merge, deploy, migrate, or publish.

## Deny / block / reconcile

1. Cloud unavailable → `BLOCKED`; no weaker or production fallback.
2. Platform/architecture mismatch, or iOS build/device QA on a non-Darwin runner → `DENY`.
3. Offered isolation weaker than required, including container vs VM → `DENY`.
4. Silent or weaker fallback → `DENY`.
5. Region or residency mismatch → `DENY`.
6. Prompt/model-visible credential delivery → `DENY`.
7. Checkpoint containing bearer credentials or PresenceProof → `DENY`.
8. Resume without revalidation or with a stale lease → `DENY`.
9. Unknown outcome → `RECONCILE`.
10. Duplicate resume does not create a second effect.
11. `CONTRACT_OK` is not execution, merge, or release permission.

JSON Schema: `runtime_provider.schema.json`. Fixture: `docs/roma/fixtures/runtime_provider.local.json`. Evaluator: `apps/web/lib/roma/runtime-provider.advisory.ts`.
