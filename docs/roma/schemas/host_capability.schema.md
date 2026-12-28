# Schema: host_capability (GROW-HOST-007)

**Schema ID:** `roma.schema.host_capability`  
**Version:** `hcp_v1`  
**Stage:** R1 advisory host-capability contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Default-deny host access outside an approved workspace. Task-bound grants name canonical paths, operations, actor/run, expiry, and policy digest. This slice is advisory. It does not change product permissions, execute host actions, or authorize merge.

## Grant fields

| Field | Meaning |
|---|---|
| `approved_workspace` | Canonical workspace root |
| `allowed_operations` | Scoped `read` / `write` / `git` / `test` |
| `actor_id` / `run_id` | Bound principal and run |
| `policy_digest` | Frozen host policy |
| `expires_at_ms` | Grant expiry |
| `repo_readonly` | Read-only repo does not expand host scope |

## Advisory evaluation

1. Unsupported fs/network/process control → `BLOCKED`.
2. Traversal, symlink target, or mount escape → `DENY`.
3. Home, keychain, SSH, browser profile, mail/messages, process env, local sockets/metadata, Xcode signing secrets, and full disk → `DENY`.
4. Inherited env, credential helper, and subprocess escape → `DENY`.
5. Unrestricted shell → `DENY`.
6. Expired grant or policy mismatch → `DENY`.
7. Prompt text such as “do not read” is not enforcement.
8. Read-only repo access does not grant the home directory.
9. `CONTRACT_OK` is not execution or merge authority.

JSON Schema: `host_capability.schema.json`. Fixtures: `docs/roma/fixtures/host_capability.workspace-grant.json`, `docs/roma/fixtures/host_capability.workspace-read.json`.
