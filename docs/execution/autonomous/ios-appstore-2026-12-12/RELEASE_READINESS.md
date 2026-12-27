# Release readiness

**Verdict:** `PARTIAL_EXTERNAL_BLOCKERS`

Attached builds are Manager `2026122605`, Worker `2026122605`, and Customer `2026122606`. Listing screenshots and usage previews for Russian, English, Spanish, and Italian are in App Store Connect. Review demo accounts signed in against production `90a1fa4`. The apps are not submitted and not approved.

Publication still needs:

- Published App Privacy nutrition labels.
- A content-rights declaration backed by image provenance.
- Live privacy and terms pages that match counsel-approved text. Production and staging still serve the August draft.
- A live public account-deletion page. Production and staging `/ru/account-deletion` currently return 404. The page is in open PR #677.
- Legal owner confirmation.

Device check: the iPhone is unavailable. Local simulator bundles contain the Russian names `АИСТРОЙКА Прораб`, `АИСТРОЙКА Менеджер`, and `АИСТРОЙКА Заказчик`. The device home-screen label was not visually confirmed.

Do not describe this as App Store approved, TestFlight live, or production GA.
