# HANDOFF

**Updated:** 2026-12-12T00:35:00Z

| Field | Value |
|---|---|
| Goal | Subscription monetization wave + unblock release path |
| Active | **Owner: unlock GitHub Actions billing** (account locked). Then CI → merge #609/#610/#611 → staging → prod. |
| Last result | #607 MERGED `0ae99bec`. Seat SQL APPLIED remote `20261211230744` (re-verified). Actions still locked (annotation confirmed 2026-12-12). Opened security PR **#611** (`cross-spawn@7.1.1`, `minimatch@11.0.10`). #609/#610 APPROVED but CI cannot start. Live `buildStamp.sha7` still `b9e1654`. |
| Branch/worktree | `docs/seat-guard-apply-receipt-2026-12-12` (#610); mobile #609; `fix/deps-cross-spawn-minimatch-2026-12-12` (#611) |
| Next | Fix GitHub billing → re-run checks → merge #609 then #610/#611 → staging health `sha7=0ae99be`+ → production promote → hosted E2E / TestFlight |
| Blockers | `B-GHA-BILLING` (Actions account locked due to billing issue) |
| Tests | Migration SQL re-verified; npm lock validate PASS; nested trees resolve patched versions; GHA NOT_RUN/empty-fail |
| Commands | After unlock: `gh pr checks 609 && gh pr merge 609 --merge`; same for 610/611 |

## Do not repeat

- Do not replay seat-guard SQL (remote `20261211230744`).
- Do not `--admin` merge to bypass required `check`.
- Dependabot majors still not blind-merge.
