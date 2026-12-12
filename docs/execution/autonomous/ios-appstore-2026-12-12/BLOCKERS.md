# Blockers — iOS App Store readiness

## Applied 2026-12-12

- Migration applied on AISTROYKA (`vthfrxehrursfloevnlp`) as remote `20261212004541` / `account_self_deletion`.
- Preflight verdict was `CANDIDATE_NOT_PROVEN_APPLIED`, exit 0. RLS is on. `anon` and `authenticated` cannot read the tombstone table or execute `prepare_account_deletion`. `service_role` can execute it.
- The Next.js route is not on production until this branch is merged and deployed. Until then the app still gets 404 from `/api/v1/account`.

## OWNER_APPROVAL_REQUIRED
- Deploy the web build that contains `DELETE /api/v1/account` to staging, then production, on the normal staging-proven SHA path.
- `APPROVE_TESTFLIGHT_UPLOAD=YES` is not set. No IPA was uploaded.
- App Store Connect API key directory `local-secrets/app-store-connect` is empty. Upload and ASC metadata cannot be scripted.
- App Store screenshots, review notes, age rating, and a review demo account are not in App Store Connect from this session.
- Sign in with Apple token revocation needs the Apple private key in the Supabase Apple provider. This session does not revoke Apple tokens itself.

## Not blockers for the code slice

- Apple Distribution identity is installed.
- App Store provisioning profiles exist locally for `ai.aistroyka.manager`, `ai.aistroyka.worker`, and `ai.aistroyka.customer`.
- App icons are opaque RGB (no alpha channel).
