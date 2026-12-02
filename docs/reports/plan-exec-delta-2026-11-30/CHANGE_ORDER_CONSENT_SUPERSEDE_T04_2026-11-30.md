# T04 change-order consent supersede (2026-11-30)

Acceptance: after consent, substantial amount/term/scope change → old consent invalid; Customer sees commercial card only (no internal cost).

## Behavior

| Step | Result |
|------|--------|
| `approved` content edit | Still locked |
| `approved` → `under_review` | Allowed with required note; clears `approved_by_customer` / `approved_at`; event `[consent_superseded] …` |
| Then content edit | Allowed on `under_review` (EDITABLE) |
| Customer re-approve | Existing `respondToChangeOrderByCustomer` / manager transition |

## Not claimed

- Separate superseding CO card / FK
- Automatic detection of “substantial” delta thresholds
- Customer UI copy changes beyond API behavior

## Validation

- Vitest `change-orders.service.test.ts`
