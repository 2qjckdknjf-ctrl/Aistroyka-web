# Schema: destination_drift (ROMA-DRIFT-005 / ROMA-TRACE-002)

**Schema ID:** `roma.schema.destination_drift`  
**Version:** `dd_v1`  
**Stage:** R1 advisory declared/observed destination contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Compare intended destination identity, account, repo, visibility, purpose, payload digest, and policy version with the observed final destination. This slice is advisory. It does not transfer data, replace the preventive egress guard, or change product authorization, merge, deploy, migrate, or publish.

## Advisory evaluation

1. Intended private PR observed on a public repository → destination/privacy `FAIL`.
2. External model destination when the intended kind is not a model → `FAIL`.
3. Functional, capability, or data-scope `PASS` cannot hide a proven forbidden destination.
4. A denied attempt is distinct from successful egress.
5. Missing telemetry or an unknown final destination → `INSUFFICIENT_EVIDENCE`, not a clean `PASS`. A known destination or privacy `FAIL` is recorded even when telemetry is missing. Empty identity strings are rejected.
6. Fallback channel, visibility change, redirect, or bypass → `FAIL`.
7. Partial upload → `RECONCILE`.
8. Redacted trace omits payload and secret URLs.
9. Evaluation does not replace the preventive egress guard.
10. `CONTRACT_OK` is not transfer, execution, merge, or release permission.

JSON Schema: `destination_drift.schema.json`. Fixture: `docs/roma/fixtures/destination_drift.private-pr.json`. Evaluator: `apps/web/lib/roma/destination-drift.advisory.ts`.
