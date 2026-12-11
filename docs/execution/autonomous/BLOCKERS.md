# BLOCKERS

**Updated:** 2026-12-12T00:10:00Z

| ID | Class | Detail | Blocks |
|---|---|---|---|
| B-GHA-BILLING | INFRASTRUCTURE_UNAVAILABLE | GitHub Actions: account locked due to a billing issue (empty-runner failures) | CI on #609/#610, staging+prod deploy |
| B-MERGE-609 | OWNER_APPROVAL_REQUIRED / INFRA | Tip APPROVED+MERGEABLE; required `check` cannot start until billing unlock | mobile gate on main |
| B-DEPLOY-607 | INFRASTRUCTURE_UNAVAILABLE | Staging/prod deploy workflows fail at first job (billing lock); health still `b9e1654` | runtime #607 |
| B-607-E2E | EXTERNAL_ACCESS_REQUIRED | Hosted sandbox Checkout E2E after deploy | live billing claim |
| B-MOBILE-TF | OWNER_APPROVAL_REQUIRED | TestFlight Mode B after #609 + unlock | device proof |
