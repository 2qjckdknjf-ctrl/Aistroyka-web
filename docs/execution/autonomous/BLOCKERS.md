# BLOCKERS

**Updated:** 2026-12-05T13:55:00Z

| ID | Class | Detail | Blocks |
|---|---|---|---|
| B-MERGE-607 | OWNER_APPROVAL_REQUIRED | Explicit owner go-ahead to merge PR #607 (APPROVED + CI green + MERGEABLE on `216e8d02`) | main landing |
| B-MERGE-609 | OWNER_APPROVAL_REQUIRED | Explicit owner go-ahead to merge PR #609 (APPROVED + CI green + MERGEABLE on `6fca5185`; iOS resume patch may bump HEAD) | main landing |
| B-607-MIG | OWNER_APPROVAL_REQUIRED + EXTERNAL_ACCESS_REQUIRED | Apply `20261202220000_paid_subscription_seat_guard.sql` after fresh project-scoped migration-history export + `migration_receipts_preflight.py --candidate`; Supabase MCP `needsAuth`; stale Oct-11 receipts insufficient | live seat/overage credit |
| B-607-E2E | EXTERNAL_ACCESS_REQUIRED | Hosted sandbox registration→checkout→webhook E2E | live billing claim |
| B-STRIPE-PROD | INFRASTRUCTURE_UNAVAILABLE | Production Worker secret edit CF 10215 until promote | prod automatic tax / secret parity |
| B-MOBILE-TF | OWNER_APPROVAL_REQUIRED | TestFlight upload with subscription gate build | device proof |
