# Handoff — iOS App Store readiness

The repo-level `docs/execution/autonomous/HANDOFF.md` is the other program's pointer and was left unchanged. This file is the pointer for the iOS publication slice.

## Goal

App Store publication readiness for Manager, Worker, and Customer.

## Active task

Finish the remaining submission blockers. Do not submit for review from this session.

## Last confirmed result

- Worktree `/Users/alex/Projects/AISTROYKA-ios-store-2026-12-19`, branch `mobile/ios-store-preparation-2026-12-19`.
- Tracked remote PR is draft [#623](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/623). Local edits are uncommitted and unpushed.
- Attached builds are Manager `2026122605`, Worker `2026122605`, and Customer `2026122606`. Versions are still `PREPARE_FOR_SUBMISSION`.
- Worker App Store Russian name is `АИСТРОЙКА Прораб`.
- Screenshots and previews for `ru`, `en-US`, `es-ES`, and `it` listed in `CURRENT_STATE.md` are COMPLETE.
- Review demo accounts signed in on production stamp `90a1fa4` and opened the synthetic demo project.
- Production account deletion returns 401 without a session.
- Production and staging health report `90a1fa4`.
- Local simulator builds contain the Russian home-screen names. The physical phone is unavailable.

## Next action

1. Publish App Privacy labels in App Store Connect after a working web session.
2. Set content rights only after the demo-image provenance is confirmed.
3. Keep privacy and terms marked as drafts until counsel approves them. Do not deploy a cosmetic removal of the draft banner.
4. Public account deletion stays blocked until PR #677 is reviewed, merged, and deployed through the normal staging-then-production path. Do not deploy from this handoff alone.
5. Confirm the Worker home-screen name on the Russian phone after the device is reachable again.
6. Do not commit unless asked. Do not submit for review.

## Continue when

The worktree is this branch. Do not use the dirty primary checkout.
