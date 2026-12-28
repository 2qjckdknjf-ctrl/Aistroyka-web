# Schema: mergeability (ROMA-PACKAGE-002 / ROMA-VER-009 / ROMA-EFFORT-002)

**Schema ID:** `roma.schema.mergeability`  
**Version:** `mb_v1`  
**Stage:** R1 advisory merge-eligibility contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md) and [AI digest reconciliation](../AI_DIGEST_RECONCILIATION_2026-10-13.md)

## Purpose

Evaluate merge eligibility from exact HEAD/base, required CI/reviews, unresolved threads, conflicts, and package/policy/evidence freshness. Advisory `CONTRACT_OK` is not merge authorization. Existing owner approval and branch protection remain the merge authority.

## Required bindings

Exact `pr_head_sha` / `expected_head_sha`, `base_sha` / `expected_base_sha`, required CI statuses, non-author reviews, package and policy digests, fresh evidence status, security findings, and independent verifier verdicts.

## Block rules

1. HEAD/base mismatch, required CI not `SUCCESS`, self-approval, pending review, unresolved threads, or conflicts → `BLOCKED`.
2. Stale package/policy digest, or evidence that is not fresh `PASS` → `BLOCKED`.
3. Security findings must record an exploitable path; CVE count alone is not proof. Any remaining finding with an exploitable path → `BLOCKED`.
4. Verifier disagreement, missing digest, or duplicate identity → `BLOCKED`.
5. `merge_authorized` stays false even when `merge_eligible` is true.

JSON Schema: `mergeability.schema.json`. Fixture: `docs/roma/fixtures/mergeability.ready.json`. Evaluator: `apps/web/lib/roma/mergeability.advisory.ts`.
