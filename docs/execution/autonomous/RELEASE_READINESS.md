# RELEASE_READINESS — subscription wave

**Verdict:** READY_FOR_OWNER_ACTION (code PRs open; not merge/deploy ready)

| Gate | Status |
|---|---|
| Catalog + Stripe prices | DONE (live catalog documented; staging secrets set earlier) |
| Web checkout + seat management (#607) | IMPLEMENTED_UNVERIFIED — CI/review pending |
| AI overage Wave H (#607) | IMPLEMENTED_UNVERIFIED — needs migration apply |
| Mobile paywall Wave I (#609) | IMPLEMENTED_UNVERIFIED — needs CI + sim smoke |
| Non-author review | BLOCKED |
| Hosted E2E | BLOCKED_EXTERNAL |
| Staging/prod promote of #607 SHA | NOT STARTED |
| Migration apply | NOT APPLIED |

Do not claim live paid GA until hosted E2E + migration + approved merge + staging-proven deploy.
