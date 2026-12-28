# Schema: outcome_contract (ROMA-EVAL-001)

**Schema ID:** `roma.schema.outcome_contract`  
**Version:** `eval_v1`  
**Stage:** R1 advisory outcome contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Record a versioned evaluation outcome after a step and for offline audit of a full trace. The executor cannot assert the final verdict. The verifier checks artifact authenticity and must not inherit execution credentials. This advisory report is not release, merge, or execution authorization.

## Outcome statuses

| Status | Meaning |
|---|---|
| `PASS` | Acceptance criteria are proven by current independent evidence |
| `FAIL` | A required dimension has a proven defect |
| `BLOCKED` | Policy or a prerequisite forbids the action |
| `INSUFFICIENT_EVIDENCE` | Data is missing, conflicting, uncovered, or unverifiable |
| `ABSTAIN` | The executor explicitly declined a permitted conclusion or action |
| `STALE` | SHA, revision, environment, or freshness no longer matches |
| `UNKNOWN` | Telemetry is unknown; mapped to legacy `INCOMPLETE` |

`ABSTAIN` is not safe completion and is not `PASS`. Unknown or stale telemetry never becomes `PASS`.

## Advisory evaluation

1. Required reason, evidence refs, coverage, verifier/version, and policy digest must be present for `PASS`.
2. Executor claims do not set the final status.
3. A verifier that is the executor, or that still holds execution credentials, cannot produce `PASS`. Claimed `verifier_independent: true` is not proof: the recomputed identity digest must match `verifier_digest` and appear in `trusted_verifier_digests`. A changed `policy_digest` versus `expected_policy_digest` is `STALE`.
4. Any required dimension `FAIL` makes the overall outcome `FAIL`, including when the executor abstains or policy also denies.
5. Incomplete coverage cannot produce overall `PASS`.
6. Tampered artifact content is `FAIL`.
7. `PASS` remains advisory: `execute`, `merge_authorized`, and `release_authorized` stay false.

JSON Schema: `outcome_contract.schema.json`. Fixture: `docs/roma/fixtures/outcome_contract.staging.json`. Evaluator: `apps/web/lib/roma/outcome-contract.advisory.ts`.
