# HANDOFF

**Updated:** 2026-12-07T00:46:00Z

| Field | Value |
|---|---|
| Goal | Subscription monetization wave |
| Active | Owner merge go-ahead for #607/#609; owner apply seat SQL; hosted E2E |
| Last result | #607 tip `963cee79` APPROVED (re-verify CI). Residuals closed: Enterprise seat preserve, paid capacity backfill, stale change retirement, AI budget re-sum, register→`/dashboard`. Migration preflight 2026-12-07 still `CANDIDATE_NOT_PROVEN_APPLIED`. #609 ready. Independent ungated P0/P1: **NONE**. |
| Branch/worktree | `/Users/alex/Projects/AISTROYKA-pr607` (#607), `/Users/alex/Projects/AISTROYKA-mobile-subscription-gate` (#609) |
| Next | Owner: merge #607→#609; apply `20261202220000_paid_subscription_seat_guard.sql`; hosted Checkout E2E; TestFlight |
| Blockers | See BLOCKERS.md |
| Tests | billing vitest **62/62 PASS**; Aikido clean |
| Commands | `cd apps/web && bunx vitest run lib/platform/billing/ app/api/v1/billing/subscription/route.test.ts` |

## Accepted residual

- Security review on subscription-gate fail-open during DB outage: intentional vs unpaid fail-closed; product prefers cabinet availability under lookup errors (pilot). Left open on #607.

## Do not repeat

- Dual-identity approve: author `2qjckdknjf-ctrl` → reviewer `6262265-cpu` via `GITHUB_REVIEWER_TOKEN`.
- No merge/migrate/TestFlight without explicit owner go-ahead.
- Supabase MCP OAuth Authenticate is broken; use PAT + Bearer.
