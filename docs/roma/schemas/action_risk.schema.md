# Schema: action_risk (ROMA-RISK-002)

**Schema ID:** `roma.schema.action_risk`  
**Version:** `ar_v1`  
**Stage:** R1 advisory contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Classify action risk from the actual operation, data, environment, and side effects. Model brand or tool name is not a risk input. This slice is advisory. It does not grant product authorization or change existing approval gates.

## Classification

| Risk | Minimum condition |
|---|---|
| R0 | Non-secret repo read with no code execution |
| R1 | Own-branch write, draft PR, or tests that execute code |
| R2 | Bounded reversible external MCP write |
| R3 | Staging migration or protected merge |
| R4 | Production deploy/migration or security-policy change |
| R5 | Disable audit or RLS; dual approval does not lift the ban |
| UNKNOWN | Deny |

Docs that change policy and tests that execute code raise the classified risk above the claimed label. A disguised production write is rejected. The executor cannot change policy to continue the task.

## Approval binding

Approval binds action, args digest, plan revision, resource, environment, approver, policy revision, budget, and expiry. Expired, replayed, or cross-resource approval is denied. A changed tool digest is denied. `ADVISORY_OK` is not execution permission.

Evaluator: `apps/web/lib/roma/action-risk.advisory.ts`. Fixture: `docs/roma/fixtures/action_risk.r1-draft-pr.json`.
