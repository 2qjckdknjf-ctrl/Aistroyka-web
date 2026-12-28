# Schema: capability_lifecycle (ROMA-CAP-002)

**Schema ID:** `roma.schema.capability_lifecycle`  
**Version:** `cl_v1`  
**Stage:** R1 advisory lifecycle contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Evaluate capability lifecycle admission after CAP-001 review. New and changed capabilities default to deny, including MCP servers, plugins, preview features, and new tools on an existing server. This slice is advisory. It does not enable, install, execute, or change product authorization, merge, deploy, migrate, or publish.

## States

`DISCOVERED → UNTRUSTED → EVALUATION → APPROVED → ENABLED`

From active states, `SUSPENDED` and `REVOKED` are allowed. `APPROVED` is not automatically `ENABLED`.

Registry key: publisher/source + pinned revision + content/schema digest.

## Advisory evaluation

1. Unavailable registry or unknown status → `BLOCKED`; no fallback allow.
2. `latest` alias or unreviewed server-side tool discovery → `DENY`.
3. Unknown tool or new server version → `DENY`.
4. Permission, network, or egress expansion → `DENY`.
5. Stale evidence → `REVALIDATE`.
6. Cross-environment, cross-project, or cross-tenant approval → `DENY`.
7. Revoked dependency or mid-run suspension → `DENY`.
8. Approved-but-disabled capability does not execute.
9. Runtime update cannot silently enable new functions.
10. Executor cannot enable a capability.
11. A changed digest, revision, permission, dependency set, network/egress target set, or tool schema cannot inherit enabled status without a new review.
12. Legal suspend and revoke transitions remain allowed. Calls against `SUSPENDED` or `REVOKED` stay denied.
13. `CONTRACT_OK` is not enable, execution, merge, or release permission.

JSON Schema: `capability_lifecycle.schema.json`. Fixture: `docs/roma/fixtures/capability_lifecycle.enabled.json`. Evaluator: `apps/web/lib/roma/capability-lifecycle.advisory.ts`.
