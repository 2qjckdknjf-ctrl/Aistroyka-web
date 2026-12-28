# Schema: capability_admission (ROMA-CAP-001 / PACKAGE-001/002)

**Schema ID:** `roma.schema.capability_admission`  
**Version:** `cap_v1`  
**Stage:** R1 advisory admission contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Admit a capability, skill, MCP server, or package only after pinned source, publisher, digest, schema, effects, license, advisory, and install-script policy are checked. This slice does **not** install, execute, download, or grant extra network/secret permissions. Existing GitHub/CI checks remain required. A vendor firewall is not a sole gate.

## Required bindings

Publisher, source, revision, content digest, schema digest, effects, license, review status, requested vs approved permissions, trusted publisher set, and previous digests for upgrades.

## Advisory evaluation

1. New or unreviewed capabilities default to `DENY`.
2. Unpinned, malicious, schema-changed, or untrusted-document packages → `QUARANTINE`.
3. A content digest without trusted publisher provenance is insufficient.
4. Unknown license or unclear advisory status → `QUARANTINE`.
5. An approved digest cannot gain extra network or secret permissions.
6. A changed content or schema digest invalidates prior approval and stays quarantined until revalidated, including when the request is not flagged as an upgrade.
7. Missing GitHub/CI checks, or a vendor-firewall-only gate → `DENY`.
8. `ADVISORY_OK` is not install or execution permission.

JSON Schema: `capability_admission.schema.json`. Fixture: `docs/roma/fixtures/capability_admission.approved.json`. Evaluator: `apps/web/lib/roma/capability-admission.advisory.ts`.
