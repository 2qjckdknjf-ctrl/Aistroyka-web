# HANDOFF

**Updated:** 2026-12-11T22:55:00Z

| Field | Value |
|---|---|
| Goal | Subscription monetization wave |
| Active | Owner merge go-ahead for #607/#609; owner apply seat SQL; hosted E2E |
| Last result | #607 tip `ede02d7c` APPROVED + `check` PASS. #609 tip `9ccf55b5` Customer invite-only + role recheck after billing restore (re-APPROVE + CI pending). Migration preflight 2026-12-11 still `CANDIDATE_NOT_PROVEN_APPLIED`. Outside owner gates: Customer residual shipped; remaining independent ungated P0/P1 = **NONE**. |
| Branch/worktree | `/Users/alex/Projects/AISTROYKA-pr607` (#607), `/Users/alex/Projects/AISTROYKA-mobile-subscription-gate` (#609) |
| Next | Owner: merge #607→#609; apply `20261202220000_paid_subscription_seat_guard.sql`; hosted Checkout E2E; TestFlight |
| Blockers | See BLOCKERS.md |
| Tests | #607 billing vitest previously 62/62; #609 Android `BillingWebsiteUrlsTest` PASS (JAVA_HOME=jbr-17); Aikido clean on Customer files |
| Commands | `cd apps/web && bunx vitest run lib/platform/billing/`; `JAVA_HOME=…/jbr-17.0.14 ./gradlew :shared:testDebugUnitTest --tests ai.aistroyka.shared.BillingWebsiteUrlsTest` |

## Accepted residual

- #607 security review: subscription-gate fail-open during DB outage (pilot cabinet availability). Left open intentionally.

## Do not repeat

- Dual-identity approve: author `2qjckdknjf-ctrl` → reviewer `6262265-cpu` via `GITHUB_REVIEWER_TOKEN`.
- No merge/migrate/TestFlight without explicit owner go-ahead.
- Dependabot majors: do not blind-merge.
- Supabase MCP OAuth Authenticate is broken; use PAT + Bearer.
