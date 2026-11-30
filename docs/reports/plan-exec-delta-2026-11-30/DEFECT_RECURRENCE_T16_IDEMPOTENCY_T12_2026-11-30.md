# Defect T16 recurrence + T12 create idempotency (2026-11-30)

Plan: #579 Dubai ACCEPTANCE_EXTENSION. Prior MERGED: #592–#597 (P0-A/B, T02/T03/T09–T11/T13/T15/T17).

## T16 — recurrence after handover

| Path | Behavior |
|------|----------|
| New punch item | `POST …/defects` body `recurrence_of` → prior same-project defect must be closed/resolved (or have resolution fields); open event note `[recurrence:<id>] post-handover recurrence` |
| Same-card reopen | `closed→open` event note `[recurrence:<self>] [reopen] …`; prior closure stays in `project_defect_events`; live resolution cleared |

**Not claimed:** DB FK column, warranty terms UI, Customer-facing finance fields.

## T12 — create idempotency (defects slice)

`x-idempotency-key` on `POST /api/v1/projects/:id/defects` uses platform idempotency cache (admin client), scoped per project route key — replay returns the same payload without a second insert.

**Not claimed:** media/invoice/acceptance idempotency across all F05–F07 surfaces (broader T12 remains PARTIAL).

## Validation

- Vitest defects.service / defects.transitions
- CODE_PRESENT on this HEAD; MERGED/RELEASED only after dual-identity merge + deploy evidence
