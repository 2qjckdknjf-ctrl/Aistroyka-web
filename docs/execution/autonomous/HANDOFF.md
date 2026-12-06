# HANDOFF

**Updated:** 2026-12-06T12:56:00Z

| Field | Value |
|---|---|
| Goal | Subscription monetization wave |
| Active | Owner merge go-ahead for #607/#609; owner apply seat SQL after preflight; hosted E2E |
| Last result | Supabase Management/MCP restored via PAT Bearer. Migration preflight `CANDIDATE_NOT_PROVEN_APPLIED` for seat SQL. AI overage credits scoped to current billing period. #607/#609 still APPROVED+CI green on prior HEADs; push period-scope + docs then re-check CI/APPROVED |
| Branch/worktree | `/Users/alex/Projects/AISTROYKA-pr607` (#607), `/Users/alex/Projects/AISTROYKA-mobile-subscription-gate` (#609 `b0698838`) |
| Next | Push/CI/re-APPROVE #607 period-scope; owner: merge #607 then #609; owner: apply `20261202220000_paid_subscription_seat_guard.sql`; hosted Checkout E2E |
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
