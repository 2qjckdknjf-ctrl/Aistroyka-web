# Customer iOS — brand kit align + Mode B — 2026-11-28

## Gap

Mode B for Worker/Manager ran without Customer. Customer shell still used crude black/gold tokens instead of V4.3 brand kit (`DESIGN_SYSTEM.md`: `#030B16` navy + `#FFC400` yellow).

## Code

- `CustomerTokens` / primary+secondary button styles aligned to Worker/Manager V4.3 palette and radii.
- Login, status, home, intake CTA, project detail chrome use brand surfaces; AccentColor = brand yellow.
- `CFBundleVersion` → `2026112802`.

## Validation

| Check | Result |
|---|---|
| UITest `testLoginScreen_reachableWithPilotIdentifiers` | **PASSED** |
| Archive / Export | **SUCCEEDED** (Apple Distribution) |
| TestFlight upload | **UPLOAD SUCCEEDED** Delivery UUID `d9e6a5cb-6fca-49ed-b0d3-34c6db51e141` |
| ASC processing | **VALID** build `2026112802` |

## Not claimed

- Physical device smoke
- Full live E2E (Layer B) with customer credentials
- Android Customer (no Android customer product app on main)
