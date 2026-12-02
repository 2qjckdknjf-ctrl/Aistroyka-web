# T14 portal change-order detail finance guard (2026-11-30)

Audit residual: portal `GET …/change-orders/:id` re-exported the projects handler, which could return `audience: manager` with internal finance fields when the actor `canManageChangeOrders`.

## Fix

- `getChangeOrderDetailForPortal` always returns `ChangeOrderPublicDetail` (commercial only).
- Portal route owns GET + `assertCustomerProjectionAllowed`; always `audience: "stakeholder"`.

## Validation

- Vitest portal detail route test
- CODE_PRESENT on this PR; MERGED after dual-identity + CI
