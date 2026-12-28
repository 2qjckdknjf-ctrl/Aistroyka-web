# Schema: reporting_snapshot (ROMA-OBS-001)

**Schema ID:** `roma.schema.reporting_snapshot`  
**Version:** `obs_v1`  
**Stage:** R1 advisory reporting contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Produce an advisory snapshot of fresh/missing/stale requirement coverage, findings and reopens, audit gaps, p50/p95 latency, incident recurrence, guard false-positive/false-negative on adjudicated fixtures, and cost per verified requirement.

This slice does **not** change the product dashboard, raise autonomy, or authorize release. Offline eval stays labeled separately from live statistics.

## Advisory evaluation

1. Coverage percent uses fresh / (fresh + missing + stale). An empty denominator is `unavailable`, never 100%.
2. Cost per verified requirement is `unavailable` when no requirement is verified or cost is unknown.
3. Missing latency samples make p50/p95 `unavailable`.
4. Successful low-risk tasks cannot raise autonomy or permissions.
5. Confidence intervals stay `unavailable` until a frozen adjudicated baseline exists.
6. The snapshot is advisory and is not merge, deploy, or dashboard-release authority.

JSON Schema: `reporting_snapshot.schema.json`. Fixture: `docs/roma/fixtures/reporting_snapshot.offline.json`. Evaluator: `apps/web/lib/roma/reporting-snapshot.advisory.ts`.
