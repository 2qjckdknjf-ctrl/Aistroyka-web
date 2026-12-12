# Current state — iOS App Store readiness

**Updated:** 2026-12-12  
**Branch:** `mobile/ios-appstore-readiness-2026-12-12`  
**Base:** `origin/main` `dab8cd0f`  
**Worktree:** `/Users/alex/Projects/AISTROYKA-ios-appstore-2026-12-12`  
**Primary checkout:** left untouched (`release/phase8-ops-2026-08-02`, dirty)

## Goal

Bring AiStroyka Manager, Worker (прораб/поле), and Customer to App Store publication readiness.

## This cycle

Implemented the review blockers that were missing in code:

- Own-account deletion: `DELETE /api/v1/account` deletes only the session user.
- Confirmation `DELETE` is required. A user id in the body is ignored.
- Worker lite clients may call only that exact DELETE path.
- Privacy Policy and Terms links in Manager settings, Worker More, and Customer profile.
- `PrivacyInfo.xcprivacy` in all three app bundles.
- Migration `20261212230000_account_self_deletion.sql` is in the repo and is not applied to production.

## Not publication

Simulator builds and a development-signed Manager archive are not an App Store upload. Store-profile archives are recorded in `TEST_RESULTS.md` after the signing run. App Store IPAs for all three apps were exported locally with store profiles. Upload stays blocked until `APPROVE_TESTFLIGHT_UPLOAD=YES` and an App Store Connect API key are present.
