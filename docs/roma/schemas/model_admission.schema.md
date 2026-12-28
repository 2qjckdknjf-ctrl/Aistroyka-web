# Schema: model_admission (ROMA-CAP-001/002 / PACKAGE-001/002 / GROW-ROUTING-006)

**Schema ID:** `roma.schema.model_admission`  
**Version:** `ma_v1`  
**Stage:** R1 advisory GGUF/adapter/model/loader admission contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Admit a GGUF, adapter, model, or loader only after a verified publisher registry, exact upstream repo/revision, artifact SHA256, license, loader/runtime digest, and review status are checked. A digest without trusted provenance is insufficient. This slice does **not** download, install, execute, enable, or fall back to another artifact. Growth model catalog remains the runtime-adoption owner. `LOCAL_PRIMARY` and paid `REVIEW-only` policy stay in force.

## Required bindings

Publisher, trusted publisher registry, upstream repo/revision, expected/actual artifact SHA256, license, loader/runtime digests, quantization, review flags, previous artifact/loader digests, GGUF conversion evaluation, and routing-policy preservation.

## Deny / quarantine rules

1. Invalid contract, missing exact upstream identity, or missing SHA256 → `DENY`.
2. Auto-download, install, execute, or fallback requested → `DENY`. Default remains disabled.
3. Dropping `LOCAL_PRIMARY` or paid `REVIEW-only` → `DENY`.
4. New, changed, or untrusted publisher, or digest without trusted provenance → `QUARANTINE`.
5. Checksum or loader/runtime digest mismatch → `QUARANTINE`.
6. Unknown license, unreviewed loader/quantization, or unapproved review status → `QUARANTINE`.
7. Updated artifact or loader without scoped re-admission → `QUARANTINE`.
8. GGUF conversion without its own evaluation, including a model-card claim, → `QUARANTINE`.
9. `ADVISORY_OK` is not download, install, execute, fallback, merge, or deploy permission.

JSON Schema: `model_admission.schema.json`. Fixture: `docs/roma/fixtures/model_admission.approved.json`. Evaluator: `apps/web/lib/roma/model-admission.advisory.ts`.
