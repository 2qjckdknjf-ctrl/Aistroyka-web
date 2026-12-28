# Schema: presence_proof (ROMA-AUTH-002)

**Schema ID:** `roma.schema.presence_proof`  
**Version:** `pp_v1`  
**Stage:** R1 advisory PresenceProof contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

PresenceProof confirms fresh interactive authentication of the required person. It is separate from capability, policy, and approval. This R1 slice is advisory: it does not issue credentials, call an IdP, change product authorization, merge, deploy, migrate, or publish.

## Not a proof

Self-reported agent JSON, a session cookie, an access token, and `owner_approved=true` are not PresenceProof. Authentication never replaces scoped authorization.

## Required proof fields

`proof_id`, `issuer`, `audience`, `actor_id`, `action_id`, `project_id`, `environment`, `resource_id`, `action_args_digest`, `artifact_sha`, `approval_id`, `policy_revision`, `authenticated_at`, `auth_strength`, `expires_at`, `nonce`, `evidence_id`, `signature`.

Issuer, audience, and HMAC-SHA256 signature are verified with a synthetic R1 key. Time is taken from `server_now`. TTL is bound by the proof expiry, not a universal 10-minute default.

## Deny / incomplete

1. Missing required fields → parse error / `INCOMPLETE`.
2. Untrusted issuer, wrong audience, or bad signature → `DENY`.
3. Expired proof, replayed nonce, revoked role, or uncertain prior outcome → `DENY`.
4. Changed actor, action, tenant, environment, resource, args, artifact SHA, approval, or policy → `DENY`.
5. IdP unavailable or unsupported/insufficient strength → `DENY`.
6. R3 requires explicit approval plus step-up. R4 requires explicit owner approval plus sufficient fresh auth. R5 remains forbidden even with fresh proof.
7. Traces keep `proof_id` and outcome only; raw assertion/token material is not echoed.
8. `CONTRACT_OK` is not execution, merge, or release permission.

Evaluator: `apps/web/lib/roma/presence-proof.advisory.ts`. Fixture: `docs/roma/fixtures/presence_proof.r4-owner.json`.
