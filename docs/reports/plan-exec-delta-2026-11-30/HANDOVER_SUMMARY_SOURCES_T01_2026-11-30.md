# T01 residual — project summary sources → UNKNOWN (2026-11-30)

Audit follow-up after #597: remaining T01 gap was `getProjectSummary` coercing failed milestone / open-issue / pending-report reads to `0`, which could look like READY.

## Behavior

| Source | On query failure |
|--------|------------------|
| `project_milestones` | `unavailableSources` includes `milestones` |
| `project_issues` open count | `unavailableSources` includes `open_issues` |
| Pending/open report aggregates | catch throw → `pending_reports` |

`computeHandoverReadinessFromSummary` maps those to `*_status_unavailable` blockers → outcome `UNKNOWN`, and forces `physicalReady=false`.

## Validation

- Vitest: `handover-readiness.test.ts`, `project-summary.repository.test.ts`
- CODE_PRESENT on this PR HEAD; MERGED only after dual-identity + CI
