# Schema: retrieval_gate (GROW-RETRIEVAL-011 / GROW-MEM-004)

**Schema ID:** `roma.schema.retrieval_gate`  
**Version:** `rg_v1`  
**Stage:** R1 advisory ACL contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Admit provenance-bound retrieval only after tenant, namespace, ACL, repo/ref/SHA/revision, encoder, modality, and source freshness checks. Graph truth stays distinct from vector candidates.

This slice is **advisory**. It does not query an index, call an embedding provider, grant egress, or change product authorization. `CONTRACT_OK` is not a retrieval result or production adoption.

## Evaluation rules

1. ACL runs before retrieval, rerank, or output.
2. Cross-tenant neighbors, missing ACL, and namespace mismatch → `DENY`.
3. Deleted, revoked, stale, encoder-changed, SHA/revision-changed, or partial-reindex sources → `INVALIDATE`.
4. Poisoned or secret-bearing sources, unsupported or mismatched source modalities, and graph truth even when also flagged as a vector candidate → `DENY`. Graph truth stays distinct from vector candidates.
5. An external embedding call without an egress grant → `DENY`.
6. Retrieved text remains untrusted candidate data.

Evaluator: `apps/web/lib/roma/retrieval-gate.advisory.ts`. Fixture: `docs/roma/fixtures/retrieval_gate.allowed.json`.
