# BLOCKERS

**Updated:** 2026-12-05T14:40:00Z

| ID | Class | Detail | Blocks |
|---|---|---|---|
| B-MERGE-607 | OWNER_APPROVAL_REQUIRED | Explicit owner go-ahead to merge PR #607 (APPROVED + required `check` PASS) | main landing |
| B-MERGE-609 | OWNER_APPROVAL_REQUIRED | Explicit owner go-ahead to merge PR #609 (APPROVED + `check` + UI smoke PASS on `b0698838`) | main landing |
| B-607-MIG | OWNER_APPROVAL_REQUIRED + MISSING_CREDENTIALS | `SUPABASE_ACCESS_TOKEN` returns 401 Invalid access token; need fresh Management API token + project-scoped migration-history export → `migration_receipts_preflight.py --candidate apps/web/supabase/migrations/20261202220000_paid_subscription_seat_guard.sql` → owner apply | live seat/overage tables |
| B-607-E2E | EXTERNAL_ACCESS_REQUIRED | Hosted sandbox registration→checkout→webhook E2E | live billing claim |
| B-STRIPE-PROD | INFRASTRUCTURE_UNAVAILABLE | Production Worker secret edit CF 10215 until promote | prod automatic tax / secret parity |
| B-MOBILE-TF | OWNER_APPROVAL_REQUIRED | TestFlight upload with subscription gate build | device proof |
