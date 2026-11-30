# T06 thin waterproofing cover/close gate (2026-11-30)

Audit follow-up (ranked slice #2 after T01 residual). Evaluator already never emits PASS; this slice enforces covering close.

## Behavior

| Step | Result |
|------|--------|
| Manager `updateTask` → `status: done` | If task text matches wet-area cover heuristics, call `assertWaterproofingCoverAllowed` |
| No latest `trade.waterproofing.wet_area` evaluation | Block (`WATERPROOFING_EVAL_MISSING`) |
| Latest verdict `ABSTAIN` / `INSUFFICIENT_EVIDENCE` / `NEEDS_REVIEW` | Block (`WATERPROOFING_COVER_BLOCKED`) |
| Latest `READY_FOR_HUMAN_REVIEW` | Allow (still not workmanship PASS) |

## Not claimed

- Full P1 package (permit → work → zone handoff)
- Non-heuristic trade tagging on tasks (no schema migration)
- Automatic PASS / quality certification

## Validation

- Vitest: `trade-completeness.service.test.ts`, `task.service.test.ts`
