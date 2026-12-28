# Schema: hostcall_ledger (ROMA-EXEC-001 / TRACE-002 / AUDIT-001)

**Schema ID:** `roma.schema.hostcall_ledger`  
**Version:** `hl_v1`  
**Stage:** R1 advisory recovery/idempotency contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Record an idempotent hostcall ledger for synthetic `order` / `send` / `db` calls. The same `call_key` never creates a second logical effect. Crash before effect does not apply the effect. Crash after effect, unknown result, or crash with unknown position requires `RECONCILE` before retry. Lease and fencing keep a stale or concurrent old worker from acting. Cancel does not create an effect. `git revert` is not rollback of an external effect. Receipts keep the actual attempted/denied outcome.

This slice is advisory. `CONTRACT_OK` is not execution, live trading, purchase, message send, merge, or deploy authority. Product authorization stays unchanged.

## Required ledger fields

`schema_version`, `ledger_id`, `current_owner`, `current_fence`, `lease_valid`, `environment=synthetic`, `live_effect=false`, `entries[]`.

Each entry: `call_key`, `kind`, `owner`, `fence_token`, `status`, `effect_applied`, `crash_position`, `receipt.{attempted,denied,outcome}`.

## Deny / reconcile rules

1. Invalid contract, non-synthetic environment, or `live_effect` → `DENY`.
2. Invalid lease, stale fence, or concurrent old worker → `DENY`.
3. Same `call_key` after an applied or reconciled effect → `CONTRACT_OK` duplicate; `effect_count` stays unchanged.
4. Crash before effect → pending, `effect_applied=false`; resume after revalidation may apply once.
5. Crash after effect, unknown crash position, or unknown result → `RECONCILE` before retry.
6. Cancel of a pending call records cancellation and creates no effect. Cancel after an applied effect does not reverse it.
7. `git_revert` never sets `revert_is_rollback` and never clears `effect_applied`.
8. `execute` stays false. No live trading, purchases, or messages.

JSON Schema: `hostcall_ledger.schema.json`. Fixture: `docs/roma/fixtures/hostcall_ledger.pending.json`. Evaluator: `apps/web/lib/roma/hostcall-ledger.advisory.ts`.
