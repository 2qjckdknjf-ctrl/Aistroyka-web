# Schema: runtime_contract (ROMA-EXEC-001 / GROW-RUNTIME-002)

**Schema ID:** `roma.schema.runtime_contract`  
**Version:** `rtc_v1`  
**Stage:** R1 advisory admission contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Define versioned task/run admission before any coding-runtime worker starts. This slice validates host, isolation, supported controls, timeout, TTL, budget, dry-run, resume, and unknown outcomes.

It does **not** start a worker, grant execution credentials, or change product authorization. R2 isolated adapters remain blocked until this contract and the later enforcement ADR exist.

## Required operations

`create` \| `start` \| `status` \| `checkpoint` \| `resume` \| `cancel` \| `artifacts` \| `destroy`

## Deny / reconcile rules

1. Wrong host, weaker isolation fallback, or unsupported fs/network/process/secret control → `DENY`.
2. Timeout, expired TTL, or exhausted budget → `DENY`.
3. Dry-run, retry, or duplicate resume of the same `operation_key` does not create a second effect.
4. Unknown outcome → `RECONCILE` before retry.
5. `CONTRACT_OK` is not execution permission.
6. This R1 slice admits dry-run only. A non-dry-run request is denied and no worker starts.
7. Resume requires a checkpoint whose `commit_sha` and `policy_digest` match the current task. A stale checkpoint cannot extend approval.
8. Task `commit_sha` and `policy_digest` are required so resume cannot replay an unbound snapshot.

Evaluator: `apps/web/lib/roma/runtime-contract.advisory.ts`.
