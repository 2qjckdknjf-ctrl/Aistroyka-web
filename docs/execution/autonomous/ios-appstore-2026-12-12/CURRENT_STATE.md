# Current state — iOS App Store readiness

**Updated:** 2026-12-27  
**Branch:** `mobile/ios-store-preparation-2026-12-19`  
**Worktree:** `/Users/alex/Projects/AISTROYKA-ios-store-2026-12-19`  
**HEAD:** `98c9f612` plus uncommitted local edits. Not committed in this session.  
**Open draft PR for the tracked remote:** [#623](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/623), `REVIEW_REQUIRED`.

## Goal

Bring AiStroyka Manager, Worker, and Customer to App Store publication readiness. This is not App Store approval and not production GA.

## Confirmed

- Production and staging `GET /api/v1/health` returned `buildStamp.sha7` `90a1fa4` on 2026-12-27.
- Unauthenticated `DELETE /api/v1/account` returned HTTP 401 `auth_required`.
- App Store Connect versions remain `PREPARE_FOR_SUBMISSION`. Attached builds are Manager `2026122605`, Worker `2026122605`, and Customer `2026122606`. All listed recent builds are `VALID` and not expired. Local `Info.plist` in this worktree still says `2026121916`. The attached 26 December binaries were not unpacked here.
- Worker App Store Russian name is `АИСТРОЙКА Прораб`. Manager is `АИСТРОЙКА Менеджер`. Customer is `АИСТРОЙКА Заказчик`.
- Locales `en-US`, `es-ES`, `ru`, and `it` are present for all three apps, with matching privacy, support, and marketing URLs.
- iPhone 6.9 and iPad screenshot sets are COMPLETE for `ru`, `en-US`, `es-ES`, and `it` on all three apps.
- iPhone 6.7 usage previews are COMPLETE for `ru`, `en-US`, `es-ES`, and `it` on all three apps. Worker English also has an iPhone 6.1 preview. Customer English also has iPhone 6.1 and iPad previews.
- Review details for all three apps have the demo account filled and review notes present.
- On 2026-12-27 the synthetic accounts signed in against production stamp `90a1fa4`. Each billing check returned `allowed: true` and `reason: pilot_cohort`. Manager and Worker listed only `Demo Apartment Renovation — Eixample`. Customer portal listed the same single project. Customer `GET /api/v1/projects` returned 403, which is expected.
- Age rating is `FOUR_PLUS`. Content rights remain unset.
- Local Debug simulator builds of all three apps succeeded. Bundled `ru.lproj/InfoPlist.strings` contain `АИСТРОЙКА Прораб`, `АИСТРОЙКА Менеджер`, and `АИСТРОЙКА Заказчик`. On the Russian store simulator home screen the three labels appear truncated as `АИСТРОЙ...`.
- `bun`-equivalent `node scripts/i18n/check-messages.js` and `I18N_CHECK_ALL=1` both passed after the legal-banner restore.

## Still open

- Content rights declaration is unset. Demo images carry OpenAI media metadata and no license record.
- App Privacy nutrition labels cannot be read or published through the public App Store Connect API. The App Store Connect web session failed again on 2026-12-27 (`authResult=FAILED`).
- Production and staging privacy and terms pages still serve the August 2026 draft text. Live `/ru/account-deletion` is 404 on production and staging. The public deletion page and factual privacy copy live in open PR [#677](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/677), which still needs non-author review, merge, and deploy.
- This worktree previously replaced the draft banners with unapproved “current policy” wording. That cosmetic removal was reversed. The pages still need counsel approval before they can be treated as final.
- Legal owner confirmation in `docs/06_PRIVACY_LEGAL_STATUS.md` is still open.
- The physical iPhone is `unavailable`. The Worker home-screen label was not confirmed on the device.
- Local changes are uncommitted. The local branch has not been pushed onto PR #623. No App Review submission.

## Do not claim

Do not describe this as App Store approved, TestFlight externally live, or production GA.
