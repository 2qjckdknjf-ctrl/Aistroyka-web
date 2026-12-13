# Handoff — AISTROYKA / ROMA install/evaluation planning, 13.12.2026

## Summary
Доступные применимые WATCH/TEST кандидаты включены в существующие plans как PLANNED_INSTALL_EVALUATION. 39 scoped references carry source/inventory/install/smoke/benchmark/integration/decision and acceptance manifest. #615/#616/#618/#617 reconciled as existing code; no duplicate helpers or product runtime claims.

## Branch
docs/ai-install-evaluation-2026-12-13 from current main 27337cecc7f2438d811a348ddd458fcc52642114. Prior #579 MERGED 12.12; a new task branch is used.

## Commits / PR
- 7a4d54fbb80f2f3358542cb76342e01e7bfd3816 — docs(plans): schedule AISTROYKA and ROMA install/evaluation work; 12 documentation files.
- [Draft PR #620](https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/620) OPEN/DRAFT, base main. All 12 remote files were read back byte-for-byte and blob-matched against the local proposal.
- The metadata follow-up records PR #620 in task/handoff/pointers/registry; its current SHA must be read from GitHub, not invented as a self-referential value. Registry head_sha is the actually observed first HEAD above, dated 13.12; merge_sha is empty.

## Changed files
Canonical AIST/ROMA plans; execution manifest and Cursor pointer; task/handoff, task/handoff indexes, STATUS/dashboard/current-focus/truth index. Registry row now records the actual PR #620 and first observed HEAD; older rows are preserved.

## Validation performed

| Check | Result |
|---|---|
| Public canonical clone + workspace_preflight.py --refresh | CURRENT_BASELINE, exit 0, HEAD=origin/main 27337cecc7f2438d811a348ddd458fcc52642114, clean/ahead0/behind0 |
| Fresh AGENTS/START_HERE/STATUS/dashboard/registry/rules | Read; docs task/handoff/pointers requirements respected |
| Existing PR overlap | #579 merged; open #345 old intelligence-sequence and #313 Sep innovation backlog do not contain this install/evaluation task |
| Docs structure/IDs/phase contracts/relative links/diff scope | PASS: unique keys/seven phases/30 relative links/preserved sources/docs-only scope; git diff --check PASS; initial 12-file remote byte/blob readback PASS |
| Product lint/typecheck/test/build/i18n/model/runtime | NOT_RUN; documentation-only change |
| Required GitHub CI / independent approval / merge | Separate gates; not claimed PASS |

## What passed
Actual checkout freshness and source reconciliation. All referenced stable keys preserve prior records; plan distinguishes cached artifacts/helper fixtures from actual inference/runtime receipts.

## What failed / unresolved blockers
No model execution attempted. Source/license/runtime/account/host unknowns remain per task; Page12Dec capabilities are source-reported. Hidden truncated 13Dec digest tail remains an open source-recovery dependency. Growth private-repo git authentication is a separate project blocker; it does not invalidate this AIST public checkout preflight.

## Exact next step
Review this docs-only Draft PR and required checks; implementation owner then performs fresh workspace/PR reconciliation, inventory and the first allowed existing P0 boundary/evidence gap before model pilot execution. Runtime evidence and any paid/external action require their own existing scope.

## Operator actions required
Independent review/protected merge according to repository rules; no new model install or deployment requested by this handoff.

## Safe to continue from mobile?
YES for plan/PR review; runtime execution needs an authorized workspace and fresh evidence.

## Safe to continue from desktop?
YES after fresh remote/PR HEAD and workspace preflight; preserve original working profiles and local assets.
