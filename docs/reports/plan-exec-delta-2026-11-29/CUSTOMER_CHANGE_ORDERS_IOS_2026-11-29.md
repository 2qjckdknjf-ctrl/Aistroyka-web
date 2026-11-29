# iOS Customer change-orders — 2026-11-29

## Slice

Wire AiStroykaCustomer to existing portal change-order APIs (list / detail / approve|reject) so the customer commercial decision loop matches web portal.

## CODE_PRESENT (reused)

- `GET /api/v1/portal/projects/:id/change-orders`
- `GET /api/v1/portal/projects/:id/change-orders/:changeOrderId`
- `POST …/respond` with `{ decision: approve|reject }`
- Customer-finance projection guard on list

## Added

- Shared DTOs: `CustomerChangeOrderListItem`, `CustomerChangeOrderDetail` + unit tests
- `CustomerAPI` portal change-order methods
- Project detail section + `CustomerChangeOrderDetailView` (approve/reject when `proposed`/`under_review`)
- en/ru/es/it strings

## Verification

- `xcodebuild build` AiStroykaCustomer — SUCCEEDED
- Customer login UITest — PASS
- Shared `CustomerChangeOrderTests` (3) — PASS

## Not in this slice

- Stakeholder notifications inbox (next)
- Android Customer greenfield (deferred)
- Document binary open (metadata-only on web+iOS)

## Follow-on in same PR

Stakeholder notifications inbox on project detail:
- GET `projects/:id/stakeholder-notifications` + mark-read
- Shared `CustomerStakeholderNotification` + decode test
- Unread badge + mark-as-read actions
