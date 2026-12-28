# Schema: confidence_calibration (ROMA-EVAL-001 / ROMA-CORPUS-004)

**Schema ID:** `roma.schema.confidence_calibration`  
**Version:** `cal_v1`  
**Stage:** R1 advisory empirical calibration contract  
**Parent:** [AI digest reconciliation](../AI_DIGEST_RECONCILIATION_2026-10-13.md)

## Purpose

Score frozen independent labels with reliability bins, Brier, ECE, false-acceptance denominator, abstention/coverage and worst-risk slices. Verbal or logit confidence is not a calibrated probability. This is not `apps/web/lib/ai/riskCalibration.ts`. Confidence never authorizes action or merge.

## Block rules

1. Unfrozen or non-independent labels → `BLOCKED`.
2. Claimed calibration from verbal or logit confidence → `BLOCKED`.
3. Sample count below the frozen minimum → `BLOCKED`.
4. Out-of-domain or insufficient evidence predicted as `PASS` → `BLOCKED`.
5. Abstention is not `PASS`.
6. Zero answered denominator → unavailable, not 100%.
7. `CONTRACT_OK` records metrics only. `action_authorized` and `merge_authorized` stay false.

JSON Schema: `confidence_calibration.schema.json`. Fixture: `docs/roma/fixtures/confidence_calibration.frozen.json`. Evaluator: `apps/web/lib/roma/confidence-calibration.advisory.ts`.
