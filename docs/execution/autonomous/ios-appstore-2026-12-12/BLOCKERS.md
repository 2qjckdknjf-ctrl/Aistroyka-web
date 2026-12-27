# Blockers — iOS App Store readiness

Updated 2026-12-27.

## Closed in this slice

- Account deletion API is live: unauthenticated `DELETE /api/v1/account` returns 401 `auth_required`.
- Listing screenshots for `ru`, `en-US`, `es-ES`, and `it` are COMPLETE on iPhone 6.9 and iPad.
- Usage previews for `ru`, `en-US`, `es-ES`, and `it` are COMPLETE on iPhone 6.7.
- Italian App Store localization is present, including support and marketing URLs.
- Review demo accounts are filled. On 2026-12-27 the same synthetic accounts signed in against production `90a1fa4` and opened only `Demo Apartment Renovation — Eixample`.
- Local simulator bundles now include Russian home-screen names for Worker, Manager, and Customer.

## Still blocking submission

- Content rights declaration is empty on all three apps.
- App Privacy nutrition labels were not confirmed published. The public API has no privacy-label resource, and App Store Connect web login failed here.
- Live privacy and terms pages still show the August draft banner. Live public account-deletion URLs return 404. PR #677 holds the public page and factual copy, and it is not merged or deployed.
- Legal owner confirmation in `docs/06_PRIVACY_LEGAL_STATUS.md` is still open.
- The physical iPhone is unavailable, so the device home-screen name is unconfirmed.
- Attached App Store builds are `2026122605` / `2026122606`. This worktree still carries local `CFBundleVersion` `2026121916` and has not been rebuilt or reattached.

## Not submission

Attached builds and COMPLETE screenshots are not App Review approval.
