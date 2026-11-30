# P0-B — defect closure requires explicit basis — 2026-11-30

## Plan source

Draft PR #579 Dubai extension: Phase 8 premature `open/in_progress → closed` without the same proof path as technical acceptance (T02/T03/T16).

Base: `origin/main` `7f322857`.

## STATIC_FINDING (reproduced)

`defects.service.ts` allowed `open → closed` and `in_progress → closed` with no resolution note; `closed` had no reopen edge.

## CODE_PRESENT

- `DefectClosureBasis`: `verified_fix` | `cancelled` | `duplicate` | `permitted_deviation`
- Early close requires one of cancelled/duplicate/permitted_deviation + reason; stores `[basis] reason` in `resolution_note` and event
- `resolved → closed` remains the verified-fix path (`[verified_fix]` event tag)
- `closed → open` reopen requires note (`[reopen] …`) so history is preserved
- Manager UI + transition API accept `closure_basis`
- i18n en/ru/es/it under `dashboardDetail`

## Tests

```text
vitest defects.service + defects.transitions → 13 passed
i18n:check (dashboardDetail scopes) → OK
```

## Not closed

- Independent reviewer acceptance T02/T03/T06/T13/T16 on live fixture
- DB column for closure_basis (intentionally deferred; basis encoded in resolution_note/event)
- Full NCR / independent acceptor role matrix

## Verdicts

| Layer | Status |
|---|---|
| CODE_PRESENT | YES |
| VERIFIED_AT_SHA | unit only |
| MERGED / RELEASED | NO |
