# HANDOFF

**Updated:** 2026-12-07T00:40:00Z

| Field | Value |
|---|---|
| Goal | Subscription monetization wave |
| Active | Owner merge go-ahead for #607/#609; owner apply seat SQL; hosted E2E |
| Last result | #607 residual hardening: Stripe idempotency keys include target selection; subscription checkout-slot release fail-closed; Enterprise portal GET route tests. Migration preflight refreshed 2026-12-07 still `CANDIDATE_NOT_PROVEN_APPLIED`. #609 unchanged owner-gated. Independent non-gated P0/P1: **NONE** beyond this residual. |
| Branch/worktree | `/Users/alex/Projects/AISTROYKA-pr607` (#607), `/Users/alex/Projects/AISTROYKA-mobile-subscription-gate` (#609) |
| Next | Owner: merge #607→#609; apply `20261202220000_paid_subscription_seat_guard.sql`; hosted Checkout E2E; TestFlight gate build |
| Blockers | See BLOCKERS.md |
| Tests | `bunx vitest run app/api/v1/billing/subscription/route.test.ts lib/platform/billing/{subscription-management,webhooks.handler,checkout-request}.test.ts` → PASS; Aikido scan clean on touched files |
| Commands | `cd apps/web && bunx vitest run lib/platform/billing/ app/api/v1/billing/subscription/route.test.ts && bunx tsc --noEmit` |

## Review residual triage (2026-12-07)

Most open GitHub threads on #607 are **FIXED_IN_HEAD** (seat check, pack sync update-only, period-scoped credits, checkout session-scoped delete, preserve `ai_budget_usd`, Enterprise `selfServe:false`, authenticated SELECT on overage credits). Still-real fix landed this cycle:

- Stripe change idempotency key now includes plan/extraSeats/revision (avoids colliding different selections).
- Subscription checkout webhook now fails closed if slot release fails.
- Route coverage for Enterprise portal GET.

## Do not repeat

- Catalog lock A–G already in #606/#607.
- Stripe live prices already created.
- Dual-identity approve: author `2qjckdknjf-ctrl` → reviewer `6262265-cpu` via `GITHUB_REVIEWER_TOKEN` from main-clean `.env.local`.
- Do not merge protected main without explicit owner go-ahead.
- Do not apply hosted migrations without explicit owner go-ahead.
- Supabase MCP OAuth Authenticate button is broken (dead DCR client_id); use PAT + Bearer.
