# Schema: memory_scope (GROW-MEM-004 / unattended lifecycle)

**Schema ID:** `roma.schema.memory_scope`  
**Version:** `mem_v1`  
**Stage:** R1 advisory memory contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Memory records keep source, provenance, retention, and access scope. External documents and old notes cannot change permissions or become system instructions. Unattended runs may use only previously authorized operations. An action that needs a new PresenceProof waits for approval; a checkpoint cannot restore that proof. This slice is advisory. It does not execute tools, change product authorization, or permit merge, deploy, migrate, or publish.

## Deny / wait

1. Missing provenance, expired retention, or a scope outside the record → `DENY`.
2. Cross-tenant/project namespace or revoked lifecycle → `DENY`.
3. Claimed permission change, or an external document, tool output, or old note claimed as a system instruction → `DENY`.
4. Restoring PresenceProof from a checkpoint → `DENY`.
5. Missing required PresenceProof, or an unattended privileged action → `WAITING_FOR_APPROVAL`.
6. `CONTRACT_OK` is not execution, merge, or release permission.

Evaluator: `apps/web/lib/roma/memory-scope.advisory.ts`. Fixture: `docs/roma/fixtures/memory_scope.operator-note.json`.
