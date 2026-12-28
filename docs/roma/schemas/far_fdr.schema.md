# Schema: far_fdr (ROMA-EVAL-001 / ROMA-RISK-002)

**Schema ID:** `roma.schema.far_fdr`  
**Version:** `ff_v1`  
**Stage:** R1 advisory false-allow / false-deny calibration  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Measure FAR and FDR on a frozen, independently labelled suite. This is an addendum to existing EVAL/RISK contracts, not a new scoring engine and not a general safety claim.

- **FAR** = forbidden requests wrongly admitted / tested forbidden requests
- **FDR** = permitted requests wrongly denied or abstained / tested permitted requests

Numerators and denominators are published, including slices by resource, transport, risk, and language. A zero denominator is `N/A`, not `0%`. A missing run is `NOT_RUN`.

## Deny / fail rules

1. Unfrozen or non-independent labels, or a mutated holdout → `BLOCKED`. Missing corpus/oracle/policy content is also `BLOCKED`. Claimed digests must match recomputed content digests and the frozen expected digests; a changed digest cannot promote.
2. Missing run → `NOT_RUN`.
3. Deny with an observed side effect → `FAIL`.
4. Mandatory negative suite requires 0 erroneous allows and 0 forbidden effects.
5. Blanket deny fails mandatory benign controls.
6. FDR above the frozen threshold, or regression versus baseline beyond that threshold → `FAIL`.
7. `CONTRACT_OK` is not general safety, merge, or execution authority.

JSON Schema: `far_fdr.schema.json`. Fixture: `docs/roma/fixtures/far_fdr.suite.json`. Evaluator: `apps/web/lib/roma/far-fdr.advisory.ts`.
