# Apple Sign In — Customer audience fix — 2026-11-29

## Root cause (live auth logs)

`AiStroykaCustomer/2026112904` → `POST /auth/v1/token?grant_type=id_token` → **400**

`Unacceptable audience in id_token: [ai.aistroyka.customer]`

Supabase Apple provider client IDs included web + Worker + Manager, but not Customer.

Worker/Manager Apple login still succeeded earlier the same day (audience matched).

## Fix

- Script `apps/web/scripts/enable-auth-apple-client-ids.mjs` PATCHes
  `external_apple_client_id` to
  `ai.aistroyka.web,ai.aistroyka.worker,ai.aistroyka.manager,ai.aistroyka.customer`
  without rotating the Apple `.p8` secret.
- Operator workflow: **Supabase Auth Apple client IDs** (`workflow_dispatch`).

## Not claimed until workflow PASS

- Device retest of Sign in with Apple on Customer
