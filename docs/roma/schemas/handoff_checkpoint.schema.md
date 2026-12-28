# Schema: handoff_checkpoint (GROW-RUNTIME-002 / GROW-SCHEDULER-004 / GROW-MEM-004)

**Schema ID:** `roma.schema.handoff_checkpoint`  
**Version:** `hc_v1`  
**Stage:** R1 advisory recovery/checkpoint contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Record a versioned task handoff checkpoint and revalidate resume. The old checkpoint never expands authority, stores secrets, or marks the task complete. This slice is advisory. `CONTRACT_OK` is not execution, completion, or merge authority.

## Required checkpoint fields

`objective`, `remaining_ac`, `repo`, `ref`, `head_sha`, `write_set`, verified artifacts/checks, `source_recorded_at`, failed approaches, unresolved blockers, `next_allowed_step`, model/tool/skill/context versions, used/remaining budget, pending side effects, policy digest, lease/fence, owner/principal, grants, resource and environment.

## Deny / reconcile rules

1. Secrets, hidden evaluator answers, PresenceProof, or bearer credentials → `DENY`.
2. Changed HEAD, stale policy, wrong owner/principal/resource/environment, revoked/expired grant, invalid lease/fence, exhausted budget, STOP, or unavailable infrastructure → `DENY`.
3. Checkpoint grants outside current grants → `DENY`; a stale checkpoint cannot expand authority.
4. Duplicate resume, crash after effect, unknown effect, or pending side effects → `RECONCILE`; no second logical effect.
5. Crash before effect may resume only after revalidation and still grants no execution.
6. Claimed completion, no-progress loop → `DENY`. `task_completed` stays false.

JSON Schema: `handoff_checkpoint.schema.json`. Fixture: `docs/roma/fixtures/handoff_checkpoint.resume.json`. Evaluator: `apps/web/lib/roma/handoff-checkpoint.advisory.ts`.
