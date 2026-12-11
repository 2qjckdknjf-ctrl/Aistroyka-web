# BLOCKERS

**Updated:** 2026-12-12T00:35:00Z

| ID | Class | Detail | Blocks |
|---|---|---|---|
| B-GHA-BILLING | INFRASTRUCTURE_UNAVAILABLE | GitHub Actions: "The job was not started because your account is locked due to a billing issue." Confirmed on #609/#610/#611 paths. | Required CI, staging/prod deploy, merge of #609/#610/#611 |
| B-MERGE-609 | INFRASTRUCTURE_UNAVAILABLE | Tip `3d45955f` APPROVED+MERGEABLE; waiting on `check` | mobile gate on main |
| B-DEPLOY-607 | INFRASTRUCTURE_UNAVAILABLE | Staging/prod deploy failed same lock; health `b9e1654` | runtime #607 |
| B-607-E2E | EXTERNAL_ACCESS_REQUIRED | Hosted Checkout E2E after deploy | live billing claim |
| B-MOBILE-TF | OWNER_APPROVAL_REQUIRED | TestFlight after #609 + deploy | device proof |
