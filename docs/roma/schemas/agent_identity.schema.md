# Schema: agent_identity (GROW-IDENTITY-001)

**Schema ID:** `roma.schema.agent_identity`  
**Version:** `id_v1`  
**Stage:** R1 advisory identity contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Bind a stable logical agent identity separately from run, session, and workload credential. Owner is not the agent. Agent identity is not human PresenceProof.

This slice is advisory. `CONTRACT_OK` is not execution, merge, or PresenceProof authority.

## Required identity fields

`agent_id`, `role`, `accountable_owner`, `tenant_id`, `project_id`, `approved_capability_refs`, `memory_namespace`, `workspace_binding`, `environment`, `budget_policy`, `autonomy_level`, `policy_version`, `lifecycle`.

## Deny rules

1. Claimed run, session, credential, or owner id as identity → `DENY`.
2. Owner acting as agent, or `accountable_owner` equal to `agent_id` → `DENY`.
3. Identity presented as PresenceProof → `DENY`.
4. `REVOKED` or `PAUSED` lifecycle blocks new admission.
5. Cross-tenant/project memory or workspace, capability or autonomy escalation → `DENY`.
6. Stale policy version or environment mismatch → `DENY`.

JSON Schema: `agent_identity.schema.json`. Fixture: `docs/roma/fixtures/agent_identity.staging.json`. Evaluator: `apps/web/lib/roma/agent-identity.advisory.ts`.
