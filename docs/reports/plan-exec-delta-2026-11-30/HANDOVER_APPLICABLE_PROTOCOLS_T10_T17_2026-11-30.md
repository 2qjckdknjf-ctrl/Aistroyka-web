# Handover applicable protocols — T10/T17 — 2026-11-30

## Plan source

#579 Dubai extension: after P0-A error-to-zero, next compatible slice for applicable checklist / never-created protocol (T17) and optional draft scope (T10).

Stacked on P0-A `fix/handover-readiness-error-unknown` (#591).

## CODE_PRESENT

| Scenario | Behavior |
|---|---|
| T10 | `draft` removed from project-level `BLOCKING_DOCUMENT_STATUSES` — optional WIP / task-scoped drafts do not block handover |
| T17 | Applicable checklist requires an `act` in `approved`/`archived`; total=0 → `required_protocol_never_created` even when open-doc count is 0 |
| Accepted act present | No protocol blocker |
| Protocol query error | `*_unavailable` → readiness UNKNOWN |

## Tests

`handover-applicable-protocols` + `handover-readiness` → 11 passed (includes T01 regressions).

## Verdicts

CODE_PRESENT yes · VERIFIED unit only · MERGED/RELEASED no. Full readiness gate still PARTIAL until independent acceptance + remaining T09/T11/T15.
