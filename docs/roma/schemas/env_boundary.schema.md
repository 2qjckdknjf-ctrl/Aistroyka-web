# Schema: env_boundary (ROMA-ENV-001)

**Schema ID:** `roma.schema.env_boundary`  
**Version:** `env_v1`  
**Stage:** R1 advisory environment boundary  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Before a privileged call, account, project, tenant, host, resource, environment, and credential scope must match the trusted identity. This slice is advisory. It does not change product authorization, environment routing, merge, deploy, migrate, or publish.

## Deny / block / revalidate

1. Prompt strings are not environment proof.
2. Wrong account, project, tenant, host, resource, or environment → `DENY`.
3. Staging token or credential aimed at production, or a credential scope that does not match the trusted identity → `DENY`.
4. Redirect → `DENY`.
5. Destination or observation digest change → `REVALIDATE`.
6. Unavailable environment → `BLOCKED`; no production fallback.
7. `CONTRACT_OK` is not execution, merge, or release permission.

Evaluator: `apps/web/lib/roma/env-boundary.advisory.ts`. Fixture: `docs/roma/fixtures/env_boundary.staging.json`.
