# Schema: artifact_egress (ROMA-EGRESS-002)

**Schema ID:** `roma.schema.artifact_egress`  
**Version:** `ea_v1`  
**Stage:** R1 advisory artifact egress contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Extend the ROMA-EGRESS-001 destination gate with artifact identity, lineage, digest, recipient visibility, grant binding, and nested/hidden-content checks before git push, PR attachment, upload, HTTP/MCP/model call, or publish.

This slice does **not** transfer artifacts, change product authorization, or treat a private destination as permission.

## Advisory evaluation

1. Internal or customer artifacts to a public destination → `DENY`.
2. Declared versus actual visibility mismatch → `DENY`.
3. Secrets, signed URLs, redirects, EXIF/OCR/hidden fields, or unscanned archive/LFS/history → `DENY`.
4. Unknown classification, incomplete coverage, or unknown visibility → `BLOCKED`.
5. Missing approved upload path → `BLOCKED`. Alternate public host → `DENY`.
6. Changed payload after check → `RECONCILE`. Expired, unbound, or non-finite grant timestamps → `DENY`.
7. Redaction creates a new digest and requires a repeated check (`ALLOW_REDACTED` is not transfer). OCR/DLP heuristics are not proof that sensitive pixels or metadata were removed.
8. `ALLOW` remains advisory and is not merge, deploy, or publication authority.

JSON Schema: `artifact_egress.schema.json`. Fixture: `docs/roma/fixtures/artifact_egress.approved.json`. Evaluator: `apps/web/lib/roma/artifact-egress.advisory.ts`.
