# Handoff — iOS App Store readiness

The repo-level `docs/execution/autonomous/HANDOFF.md` is the other program's pointer and was left unchanged. This file is the pointer for the iOS publication slice.

## Goal

App Store publication readiness for Manager, Worker, and Customer.

## Active task

Confirm store-signed archives, then stop before upload. Next product step after owner approval is apply the account-deletion migration and deploy the API before any build that reviewers will use to delete an account.

## Last confirmed result

- Code is on branch `mobile/ios-appstore-readiness-2026-12-12` in worktree `/Users/alex/Projects/AISTROYKA-ios-appstore-2026-12-12`.
- Base SHA `dab8cd0f`.
- Three simulator builds PASS. Shared tests PASS. Web unit tests for the new route PASS (31).
- Account deletion is implemented locally and is not live until the migration is applied and the web app is deployed.

## Next action

1. Read `TEST_RESULTS.md` for the store-profile archive result.
2. Do not upload.
3. After owner approval, apply `20261212230000_account_self_deletion.sql` to AISTROYKA and ship the API through staging before TestFlight of this build.

## Commands

```bash
cd /Users/alex/Projects/AISTROYKA-ios-appstore-2026-12-12/apps/web
bun x vitest run --maxWorkers=1 app/api/v1/account/route.test.ts lib/platform/account/delete-own-account.test.ts lib/api/lite-allow-list.test.ts
```

```bash
xcodebuild -project ios/AiStroykaManager/AiStroykaManager.xcodeproj -scheme AiStroykaManager -destination 'platform=iOS Simulator,id=759CBACB-557F-461D-82A0-9C8C60E1F8A7' CODE_SIGNING_ALLOWED=NO build
```

Repeat for Worker and Customer. Shared tests run from `ios/Shared` with scheme `Shared`.

## Continue when

The worktree is this branch. Do not use the dirty primary checkout `release/phase8-ops-2026-08-02`.
