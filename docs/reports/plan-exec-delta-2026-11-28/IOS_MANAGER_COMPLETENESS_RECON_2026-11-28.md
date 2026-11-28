# iOS Manager — completeness + reconciliation parity — 2026-11-28

## Reality check

- Main tip `0517795c` deployed staging+prod (`buildStamp.sha7=0517795`).
- Web Manager completeness/recon UI already CODE_PRESENT (#485/#486); Graph invalidate-on-revoke CODE_PRESENT (#527).
- iOS Manager previously **MISSING** API/UI for these routes.
- Gemini/ZDR/device + Play draft→completed remain OWNER_GATE; Dependabot majors skipped.

## Slice

Additive iOS Manager surface over existing APIs:

- `GET projects/:id/completeness/templates`
- `POST projects/:id/completeness/evaluate` (empty inventory → honest non-PASS verdict)
- `GET projects/:id/reconciliation/findings`

Entry: project detail → Completeness & reconciliation (`ProjectCompletenessReconView`). Contractor-internal copy; no customer finance fields.

## Validation

| Check | Result |
|---|---|
| `xcodebuild build` AiStroykaManager | **SUCCEEDED** |
| UITest login smoke | **PASSED** |
| Aikido on touched paths | see PR |

## Not claimed

- Live authenticated evaluate/findings E2E on device
- Android Manager parity
- Web Playwright tab smoke (still optional)
