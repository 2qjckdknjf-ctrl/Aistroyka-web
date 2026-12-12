# Autonomous plan — three iOS apps to App Store

Scope: AiStroyka Manager, AiStroyka Worker, AiStroyka Customer. Android is outside this cycle.

## Done in this cycle

1. Audit against `origin/main` `dab8cd0f`, not the stale primary checkout.
2. Account deletion API and in-app entry for all three apps.
3. Privacy Policy and Terms links.
4. Privacy manifests in the app bundles.
5. Simulator builds, Shared tests, store-profile IPA export for all three. No upload.

## Still required before App Review can pass deletion

1. Owner applies `20261212230000_account_self_deletion.sql` on AISTROYKA.
2. Owner deploys the web API through staging, then production.
3. Owner sets `APPROVE_TESTFLIGHT_UPLOAD=YES` and provides an App Store Connect API key, or uploads the local IPAs from Xcode/Transporter.
4. App Store Connect metadata: screenshots, review account, privacy answers, age rating.
5. Sign in with Apple revocation stays with the Supabase Apple provider key. This client does not call Apple's revoke endpoint.

## Out of scope

Play upload, design-canon web work, and merging the dirty `release/phase8-ops-2026-08-02` tree.
