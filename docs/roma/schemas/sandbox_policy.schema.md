# Schema: sandbox_policy (ROMA-SANDBOX-002)

**Schema ID:** `roma.schema.sandbox_policy`  
**Version:** `sbx_v1`  
**Stage:** R1 advisory project sandbox contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Project sandbox policy is the upper bound. A task or session may only narrow rights. The manifest names canonical filesystem roots, default-deny network, credential references without secret values, pinned capability digests, resource limits, and fail-closed enforcement controls. This slice is advisory. It does not start a runtime, change product permissions, or authorize merge, deploy, migrate, or publish.

## Deny / block / do-not-execute

1. Missing sandbox, unsupported control, non-fail-closed policy, unrestricted fallback, or advisory-optional isolation → `DO_NOT_EXECUTE`.
2. Path traversal, symlink escape, write outside write roots, or deny-root hit → `DENY`. Deny roots take priority.
3. Home, SSH agent, process env, and Docker socket mounts → `DENY`.
4. Localhost, LAN, metadata, production endpoints, unknown destinations, redirect, and DNS rebinding → `DENY`.
5. Credential values, unapproved refs, and production credential scope → `DENY`.
6. Subprocess inheritance or escape → `DENY`.
7. Incomplete teardown → `BLOCKED`.
8. Task widening of write roots or allow hosts → `DENY`.
9. `CONTRACT_OK` is not execution, merge, or release permission.

Evaluator: `apps/web/lib/roma/sandbox-policy.advisory.ts`. Fixture: `docs/roma/fixtures/sandbox_policy.isolated-worktree.json`.
