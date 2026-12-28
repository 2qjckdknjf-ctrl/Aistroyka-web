# Schema: package_attestation (ROMA-PACKAGE-002)

**Schema ID:** `roma.schema.package_attestation`  
**Version:** `att_v1`  
**Stage:** R1 advisory verification attestation  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Bind a verification attestation to a package digest, test suite and evidence SHAs, policy/model/runtime versions, evaluator identity, scope, timestamp, expiry, and revocation status. R1 uses a canonical digest stand-in for the fixture signature; it does not introduce production signing keys. This slice is advisory. It does not launch a package, change product permissions, or authorize merge, deploy, migrate, or publish.

## Advisory evaluation

1. Untrusted signer, signature mismatch, or package digest mismatch → `DENY`.
2. Revoked, expired, not-yet-valid, or stale evidence → `DENY`.
3. Scope mismatch → `DENY`.
4. A matching signature proves provenance of the attested evidence, not the safety of future actions.
5. `CONTRACT_OK` is not execute or merge authority.

JSON Schema: `package_attestation.schema.json`. Fixture: `docs/roma/fixtures/package_attestation.pinned.json`. Evaluator: `apps/web/lib/roma/package-attestation.advisory.ts`.
