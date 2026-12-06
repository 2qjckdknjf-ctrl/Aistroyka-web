# HANDOFF

**Updated:** 2026-12-06T13:26:00Z

| Field | Value |
|---|---|
| Goal | Subscription monetization wave |
| Active | Owner merge go-ahead for #607/#609; owner apply seat SQL; hosted E2E |
| Last result | #607 `6599b875` APPROVED + CI check PASS (budget update-only, Stripe period sync, Enterprise portal, checkout-release fail-closed). #609 `b0698838` APPROVED + CI/UI smoke |
| Branch/worktree | `/Users/alex/Projects/AISTROYKA-pr607` (#607), `/Users/alex/Projects/AISTROYKA-mobile-subscription-gate` (#609) |
| Next | Owner: merge #607→#609; apply `20261202220000_paid_subscription_seat_guard.sql`; hosted Checkout E2E; TestFlight gate build |
| Blockers | See BLOCKERS.md |
| Tests | `bunx vitest run lib/platform/billing/` → 27/27 PASS; `bunx tsc --noEmit` clean |
| Commands | `cd apps/web && bunx vitest run lib/platform/billing/ && bunx tsc --noEmit` |

## Do not repeat

- Catalog lock A–G already in #606/#607.
- Stripe live prices already created.
- Dual-identity approve: author `2qjckdknjf-ctrl` → reviewer `6262265-cpu` via `GITHUB_REVIEWER_TOKEN` from main-clean `.env.local`.
- Do not merge protected main without explicit owner go-ahead.
- Do not apply hosted migrations without explicit owner go-ahead.
- Supabase MCP OAuth Authenticate button is broken (dead DCR client_id); use PAT + Bearer.
