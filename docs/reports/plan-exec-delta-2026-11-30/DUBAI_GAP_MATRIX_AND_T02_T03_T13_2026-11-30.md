# Dubai plan gap matrix + T02 / T03 / T13 (2026-11-30)

Plan source: GitHub issue/PR **#579** (`docs(plans): reconcile AI updates and Dubai construction requirements through 2026-11-30`), ACCEPTANCE_EXTENSION scenarios vs `origin/main` after merge of #596 (`b29f3688`).

## Classification (CODE_PRESENT ≠ VERIFIED ≠ MERGED ≠ RELEASED)

| Item | Status after #596 | Notes |
|------|-------------------|--------|
| P0-A readiness error→UNKNOWN | MERGED | #592 |
| P0-B closure_basis / reopen clears resolution | MERGED (partial→extended here) | #593; T02/T03 extended in this PR |
| T09 physicalReady | MERGED | #595 |
| T10 draft protocols excluded | MERGED | earlier delta |
| T11 stale readiness / expected_outcome | MERGED | #595 |
| T15 approved→under_review + revoked protocol | MERGED | #596 |
| T17 never-created act | MERGED | earlier delta |
| **T02** critical cannot early-close | **CODE_PRESENT (this PR)** | severity=`critical` → must use verified_fix path |
| **T03** duplicate → primary link | **CODE_PRESENT (this PR)** | `duplicate_of` + `[duplicate:<uuid>]` note; primary must stay open |
| **T13** independent acceptor | **CODE_PRESENT (this PR)** | assignee cannot `resolved` their own defect |
| T01 / T04–T08 / T12 / T16 / P1 waterproofing | PARTIAL / LATER | not in this slice; P1 package next after merge |
| Mode B device / Play / Gemini | OWNER_GATE | unchanged |

## This PR behavior

1. **T02**: `transitionDefect` rejects early `open|in_progress→closed` when `severity === "critical"`. Manager UI hides early-close option for critical.
2. **T03**: early close with `closure_basis=duplicate` requires body `duplicate_of` (UUID of another same-project defect that is still not resolved/closed). Resolution/event note uses `[duplicate:<id>] …`. Primary remains the handover blocker.
3. **T13**: `ready_for_verification→resolved` rejected when `assigned_to === actor`.

## Validation

- Vitest: `defects.service.test.ts`, `defects.transitions.test.ts`
- `bun run i18n:check` (dashboardDetail keys)

## Not claimed

- Live staging E2E for T02/T03/T13
- RELEASED / production deploy
- Full P1 waterproofing package
