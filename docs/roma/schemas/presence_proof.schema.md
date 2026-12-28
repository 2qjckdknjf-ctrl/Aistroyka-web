# Schema: presence_proof (GROW-SECRETS-008 / ROMA-AUTH-001 / ROMA-AUTH-002)

**Schema ID:** `roma.schema.presence_proof`  
**Version:** `pp_v1`  
**Stage:** R1 advisory broker / PresenceProof contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Specify step-up PresenceProof and credential-broker admission before any credentialed external action. This slice is advisory. It does not mint credentials, call providers, or change product authorization/approval gates. Growth remains the adapter owner.

## Deny / unsupported

1. Authentication never replaces authorization. Missing authorization or proof → `DENY`.
2. Proof binds principal, resource, repo, account, environment, action, diff, budget, policy and expiry. Stale, replayed, or cross-resource proof → `DENY`.
3. Wrong repo/account/env/action, redirect, revoke, or broker outage → `DENY`.
4. Canary scan: any secret in prompt/checkpoint/log/artifact/error, or a model-visible credential → `DENY`.
5. Provider without native narrow tokens and without a bounded proxy → `UNSUPPORTED`.
6. Browser login requires cookie/session isolation and post-login action control. Hiding the password alone is insufficient → `DENY`.
7. `ADVISORY_OK` is not execution permission and does not reveal a secret.

Evaluator: `apps/web/lib/roma/presence-proof.advisory.ts`. Fixture: `docs/roma/fixtures/presence_proof.r1-broker.json`.
