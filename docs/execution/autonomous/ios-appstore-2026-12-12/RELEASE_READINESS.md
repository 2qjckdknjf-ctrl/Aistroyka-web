# Release readiness

**Verdict:** `PARTIAL_EXTERNAL_BLOCKERS`

The three apps compile, the Shared tests pass, and App Store IPAs were exported locally with store profiles (`get-task-allow` false). They are not submitted.

Publication still needs:

- Migration applied on the live database.
- Web deploy of `DELETE /api/v1/account` so reviewers can actually delete an account.
- Owner upload approval and either Transporter/Xcode upload or an App Store Connect API key.
- App Store Connect metadata and a review demo account.
- Device check is a process launch of the development builds on a connected iPhone 17 Pro. It is not a login or deletion walkthrough.

Do not describe this as App Store approved, TestFlight live, or production GA.
