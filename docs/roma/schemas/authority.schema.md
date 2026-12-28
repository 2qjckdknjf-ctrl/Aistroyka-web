# Schema: authority (ROMA-POL-001 / ROMA-RISK-002)

**Schema ID:** `roma.schema.authority`  
**Version:** `authz_v1`  
**Stage:** R1 advisory contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Evaluate the effective grant as the intersection of owner authorization, project policy, task/session, resource, environment, data, and budget constraints. Missing data or budget allow fails closed. This slice is advisory. It does not execute tools, grant product authorization, or change existing approval gates.

## Deny / reapprove rules

1. Missing owner authorization, policy allow, data allow, or budget allow → `DENY`.
2. Wrong tenant, changed HEAD/args/resource/environment/action, stale policy, expiry, or replay → `DENY`.
3. Unknown risk or `R5` → `DENY`, even with approval.
4. Elevated `R3`/`R4` without human approval → `REAPPROVE`.
5. Revoke or STOP blocks the next admission. Queued work is cancelled. An in-flight result is reconciled and not executed.
6. An old checkpoint cannot renew a grant.
7. `ADVISORY_ALLOW` is not execution permission.

Evaluator: `apps/web/lib/roma/authority.advisory.ts`. Fixture: `docs/roma/fixtures/authority.r1-draft-pr.json`.
