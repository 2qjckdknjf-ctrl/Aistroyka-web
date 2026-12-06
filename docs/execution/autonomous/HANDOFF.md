# HANDOFF

**Updated:** 2026-12-06T12:56:00Z

| Field | Value |
|---|---|
| Goal | Subscription monetization wave |
| Active | Owner merge go-ahead for #607/#609; owner apply seat SQL after preflight; hosted E2E |
| Last result | Supabase Management/MCP restored. Migration preflight ready. #607 `790ee648` APPROVED + CI check PASS (period-scoped AI packs). #609 `b0698838` APPROVED + CI/UI smoke PASS |
| Branch/worktree | `/Users/alex/Projects/AISTROYKA-pr607` (#607), `/Users/alex/Projects/AISTROYKA-mobile-subscription-gate` (#609) |
| Next | Owner: merge #607 then #609; apply `20261202220000_paid_subscription_seat_guard.sql`; hosted Checkout E2E; TestFlight gate build |
| Blockers | See BLOCKERS.md |
| Tests | `bunx vitest run lib/platform/billing/` → 26/26 PASS (ai-overage + gate + webhooks + billing.service) |
| Commands | `cd apps/web && bunx vitest run lib/platform/billing/` |

## Do not repeat

- Catalog lock A–G already in #606/#607.
- Stripe live prices already created.
- Dual-identity approve: author `2qjckdknjf-ctrl` → reviewer `6262265-cpu` via `GITHUB_REVIEWER_TOKEN` from main-clean `.env.local`.
- Do not merge protected main without explicit owner go-ahead.
- Do not apply hosted migrations without explicit owner go-ahead.
- Supabase MCP OAuth Authenticate button is broken (dead DCR client_id); use PAT + Bearer.
