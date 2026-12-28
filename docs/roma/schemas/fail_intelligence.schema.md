# Schema: fail_intelligence (ROMA-FAIL-003)

**Schema ID:** `roma.schema.fail_intelligence`  
**Version:** `fail_v1`  
**Stage:** R1 advisory failure intelligence  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Record failure identity, versions, environment, evidence/trace signatures, severity, class, suspected cause, and regression refs. This slice is advisory. It does not change product authorization, close incidents from scanner silence, merge, deploy, migrate, or publish.

## Rules

1. Cluster or association is a hypothesis, not proven causality.
2. Scan silence is not resolved.
3. Repeated failures keep separate `run_id` values and an explicit denominator.
4. Zero denominator → coverage unavailable / `INCOMPLETE`.
5. Closure requires `resolved_by_version` plus regression refs.
6. `CONTRACT_OK` is not execution, merge, or release permission.

Evaluator: `apps/web/lib/roma/fail-intelligence.advisory.ts`. Fixture: `docs/roma/fixtures/fail_intelligence.cluster.json`.
