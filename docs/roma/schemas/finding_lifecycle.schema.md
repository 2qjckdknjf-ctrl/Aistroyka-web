# Schema: finding_lifecycle (ROMA-INC-001 / ROMA-FAIL-003)

**Schema ID:** `roma.schema.finding_lifecycle`  
**Version:** `fl_v1`  
**Stage:** R1 advisory state machine  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Track a security finding from discovery through independent closure. The contract is advisory. It does not authorize merge, deploy, production fixes, or product authorization changes.

## Identity

Canonical fingerprint: `asset|repo|path|rule|cwe|source_revision`. Recurrence reopens the same finding id. It does not create a duplicate.

## Required fields

`finding_id`, fingerprint inputs, aliases, discovery/last-seen times, severity, rationale, exploitability, affected versions, owner, due milestone, containment, evidence refs, and state.

## States

`discovered → triaged → confirmed → fix_in_progress → fix_proposed → verification_pending → resolved`

`accepted_risk` and `false_positive` require a reason, an independent approver, and expiry. Recurrence of a closed finding moves it to `reopened`.

## Closure rules

1. Scan silence is not resolution.
2. Closure requires a fix PR, exact commit, regression tests, negative tests, and an independent PASS.
3. Runtime findings also need deployment evidence.
4. A confirmed, reopened, or still-unfixed critical finding blocks the relevant release until independently closed. A non-critical recurrence reopens without blocking the release.
5. A production fix cannot be self-approved.

JSON Schema: `finding_lifecycle.schema.json`. Evaluator: `apps/web/lib/roma/finding-lifecycle.advisory.ts`.
