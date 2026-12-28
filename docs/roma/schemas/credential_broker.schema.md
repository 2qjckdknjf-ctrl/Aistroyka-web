# Schema: credential_broker (GROW-SECRETS-008 / ROMA-AUTH-001 / ROMA-AUTH-002)

**Schema ID:** `roma.schema.credential_broker`  
**Version:** `cb_v1`  
**Stage:** R1 advisory broker and PresenceProof contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Specify step-up PresenceProof and credential-broker admission before any credentialed external action. This slice is advisory. It does not inject a credential, execute a provider call, or change product authorization.

## Rules

1. Authentication never replaces authorization.
2. PresenceProof binds principal, resource, action, diff, budget, policy, and expiry. Stale, replayed, unbound, cross-resource, changed budget/policy, or principal mismatch → `DENY`.
3. Wrong repo, account, environment, or action → `DENY`. Redirect or revoke → `DENY`. Provider outage → `BLOCKED`.
4. A provider without a native narrow token is unsupported unless a bounded proxy is declared.
5. Browser login requires cookie/session isolation and post-login action control.
6. Canary or secret material on every exit — prompt, checkpoint, log, artifact, or error — → `DENY`. Browser login without post-login action control also denies.
7. This R1 slice never sets `execute`, `inject_credential`, or `model_visible_secret`.

Evaluator: `apps/web/lib/roma/credential-broker.advisory.ts`. Fixture: `docs/roma/fixtures/credential_broker.allowed.json`.
