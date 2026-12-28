# Schema: context_runtime (GROW-RETRIEVAL-011 / GROW-MEM-004)

**Schema ID:** `roma.schema.context_runtime`  
**Version:** `ctx_rt_v1`  
**Stage:** R1 advisory context-runtime contract  
**Parent:** [AI digest reconciliation](../AI_DIGEST_RECONCILIATION_2026-10-13.md)

## Purpose

Project task-bound context only after source authority, freshness and ACL checks. Progressive disclosure exposes allowlisted fields. Budget and truncation stay explicit. Candidate lesson memory cannot override current code or signed policy. This contract does not authorize retrieval, execution or merge.

## Block rules

1. ACL failure → `DENY` before output.
2. Deleted, revoked or stale source, or code/policy revision mismatch → `INVALIDATE`.
3. Requested field outside the task-bound projection → `DENY`.
4. Budget overflow without truncation, or truncation without surfacing → `DENY`.
5. Lesson override of current code or signed policy → `DENY`.
6. `execute`, `retrieve` and `merge_authorized` stay false.

JSON Schema: `context_runtime.schema.json`. Fixture: `docs/roma/fixtures/context_runtime.current.json`. Evaluator: `apps/web/lib/roma/context-runtime.advisory.ts`.
