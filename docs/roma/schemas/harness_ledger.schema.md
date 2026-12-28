# Schema: harness_ledger (ROMA-TRACE-002 / ROMA-DRIFT-005 / ROMA-OBS-001)

**Schema ID:** `roma.schema.harness_ledger`  
**Version:** `harn_v1`  
**Stage:** R1 advisory three-loop ledger  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Correlate `task → attempt → PR → HEAD checks → merge → deploy → healthy evidence`. Inner retries/time/cost, outer acceptance/rework, and meta recurrence/human intervention stay explicit. Unknown denominator or unknown state stays `UNKNOWN`. Verified Remediation Time ends at a healthy deployed fix, not at PR creation.

This slice is advisory. It does not merge, deploy, migrate, publish, or change product authorization.

## Advisory evaluation

1. HEAD SHA mismatch → `DENY`.
2. Unknown denominator or unknown state → `UNKNOWN`.
3. PR creation without merge, deploy, and healthy evidence → `INCOMPLETE`.
4. Merge without a healthy deployed fix → `INCOMPLETE`.
5. Complete healthy deployed fix → `CONTRACT_OK` with `remediation_complete=true`.
6. `merge_authorized`, `deploy_authorized`, and `execute` stay false.

JSON Schema: `harness_ledger.schema.json`. Fixture: `docs/roma/fixtures/harness_ledger.healthy.json`. Evaluator: `apps/web/lib/roma/harness-ledger.advisory.ts`.
