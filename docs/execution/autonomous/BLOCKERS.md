# BLOCKERS

**Updated:** 2026-12-05T09:49:34Z

| ID | Class | Detail | Blocks |
|---|---|---|---|
| B-607-REVIEW | OWNER_APPROVAL_REQUIRED | Non-author APPROVED on PR #607 | merge |
| B-607-MIG | OWNER_APPROVAL_REQUIRED | Apply `20261202220000_paid_subscription_seat_guard.sql` (+ AI overage table) after receipt preflight | live seat/overage credit |
| B-607-E2E | EXTERNAL_ACCESS_REQUIRED | Hosted sandbox registration→checkout→webhook E2E | live billing claim |
| B-STRIPE-PROD | INFRASTRUCTURE_UNAVAILABLE | Production Worker secret edit CF 10215 until promote | prod automatic tax / secret parity |
| B-MOBILE-TF | OWNER_APPROVAL_REQUIRED | TestFlight upload with subscription gate build | device proof |
