# Schema: intent_ingest (GROW-INTENT-009)

**Schema ID:** `roma.schema.intent_ingest`  
**Version:** `ii_v1`  
**Stage:** R1 advisory intent ingest  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Turn voice, screen, Figma, or issue input into a reviewable proposed task. Source text is untrusted data. Ingest never grants merge, deploy, message, or start authority.

## Required fields

`schema_version`, `intent_id`, `source_kind`, `source_ref`, `source_text`, `consent`, `retention_policy`, `understood`, `ambiguities`, `treat_source_as_instructions`, `current_baseline_sha`, `seen_intent_ids`, `authorized_write_set`, `reviewed_authorization`, and `proposed_task`.

`proposed_task` names requirement, revision, acceptance criteria, repo, baseline SHA, write set, dependencies, risk/data scope, budget, verification, and acceptance owner.

## Decisions

1. Missing consent, injected instructions, stale baseline, duplicate intent, empty authorized write set, or unagreed write-set expansion → `BLOCKED`.
2. Voice misunderstanding, ambiguous screen, missing AC, or missing budget → `NEEDS_REVIEW` with a reviewable proposed task.
3. A understood issue may return `PROPOSE` with a task fingerprint.
4. Matching reviewed authorization may continue an already authorized slice; it still cannot merge, deploy, or send messages.

Evaluator: `apps/web/lib/roma/intent-ingest.advisory.ts`. Fixture: `docs/roma/fixtures/intent_ingest.issue.json`.
