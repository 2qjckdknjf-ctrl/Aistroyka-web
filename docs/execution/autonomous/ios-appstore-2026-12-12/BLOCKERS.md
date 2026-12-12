# Blockers — iOS App Store readiness

## OWNER_APPROVAL_REQUIRED

- Apply migration `apps/web/supabase/migrations/20261212230000_account_self_deletion.sql` to project AISTROYKA (`vthfrxehrursfloevnlp`). Until then the API returns 503 and account deletion is not live.
- Deploy the web build that contains `DELETE /api/v1/account` to staging, then production, on the normal staging-proven SHA path.
- `APPROVE_TESTFLIGHT_UPLOAD=YES` is not set. No IPA was uploaded.
- App Store Connect API key directory `local-secrets/app-store-connect` is empty. Upload and ASC metadata cannot be scripted.
- App Store screenshots, review notes, age rating, and a review demo account are not in App Store Connect from this session.
- Sign in with Apple token revocation needs the Apple private key in the Supabase Apple provider. This session does not revoke Apple tokens itself.

## Not blockers for the code slice

- Apple Distribution identity is installed.
- App Store provisioning profiles exist locally for `ai.aistroyka.manager`, `ai.aistroyka.worker`, and `ai.aistroyka.customer`.
- App icons are opaque RGB (no alpha channel).
