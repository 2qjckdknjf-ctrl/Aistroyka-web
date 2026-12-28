# Schema: adversarial_diagnosis (ROMA independent verdict)

**Schema ID:** `roma.schema.adversarial_diagnosis`  
**Version:** `ad_v1`  
**Stage:** R1 advisory independent diagnosis  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Evaluate a claimed root cause and fix only after an independent reviewer attempts to disprove them. The review checks recorded tool actions, the diff SHA, unchanged tests unless independently accepted, and the post-deploy baseline. This slice does not change product authorization, CI gates, merge, or deploy.

`CONTRACT_OK` is not merge or deploy permission. An executor cannot self-declare PASS.

## Verdicts

1. Executor self-declared PASS, same executor/reviewer, SHA mismatch, tool-action mismatch, unaccepted test change, or remaining alternate root cause → `FAIL`.
2. Missing exact SHA, missing baseline, missing tool actions, or no disproof attempt → `INCOMPLETE`.
3. Independent disproof with matching SHA, recorded actions, and baseline → `CONTRACT_OK`, still advisory.

Evaluator: `apps/web/lib/roma/adversarial-diagnosis.advisory.ts`. Fixture: `docs/roma/fixtures/adversarial_diagnosis.independent.json`.
