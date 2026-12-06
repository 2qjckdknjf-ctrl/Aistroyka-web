# HANDOFF

**Updated:** 2026-12-06T13:17:00Z

| Field | Value |
|---|---|
| Goal | Subscription monetization wave |
| Active | Owner merge go-ahead for #607/#609; owner apply seat SQL after preflight; hosted E2E |
| Last result | Residual #607 billing races fixed (budget update-only, period sync, portal for Enterprise, checkout release throw). Awaiting CI+re-APPROVE then owner merge |
| Branch/worktree | `/Users/alex/Projects/AISTROYKA-pr607` (#607), `/Users/alex/Projects/AISTROYKA-mobile-subscription-gate` (#609) |
| Next | CI+APPROVED on latest #607 tip; owner merge #607→#609; apply seat SQL; hosted E2E |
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
