# T11 — stale readiness conflict on handover transition — 2026-11-30

## Prior MERGED

| PR | SHA | Scope |
|---|---|---|
| #592 | `dc221c0d` | P0-B defect closure |
| #591 | `7def2c1c` | P0-A + T10/T17 |
| #593 | `5d466f97` | T09 physicalReady |

## CODE_PRESENT

- Transition accepts optional `expected_outcome` + `expected_checked_at`
- Server recomputes readiness; outcome mismatch → `STALE_READINESS` (HTTP 409), status not written
- Manager UI always sends the loaded readiness snapshot; 409 invalidates query for refresh
- Matching expected_outcome still allows advance

## Tests

`project-handover.service.test.ts` — 5 passed (includes T11 stale + match)

## Verdicts

CODE_PRESENT yes · unit PASS · MERGED/RELEASED no
