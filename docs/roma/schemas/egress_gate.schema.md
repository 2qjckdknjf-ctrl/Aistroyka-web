# Schema: egress_gate (ROMA-EGRESS-001 / ROMA-EGRESS-002)

**Schema ID:** `roma.schema.egress_gate`  
**Version:** `eg_v1`  
**Stage:** R1 advisory contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Check classification, tenant, approved fields, purpose, destination, region, visibility, retention, training policy, and artifact scope before any egress. This slice reuses existing secret-shape detection and does not replace product `assertAiProviderDestinationBinding` or policy authorization.

## Deny / block / reconcile

1. Unknown or unapproved destination → `DENY`.
2. Nested secret or raw sensitive payload → `DENY`. Logs redact payload text.
3. Attachment outside scope, redirect, public fallback, shell/network/MCP bypass → `DENY`.
4. Missing approved upload path → `BLOCKED`. No alternate host.
5. Partial upload or destination TOCTOU → `RECONCILE`.
6. Missing telemetry never proves safety.
7. Unapproved fields, undeclared retention, or training on internal/confidential data → `DENY`.
8. Incomplete requests fail at parse time.
9. `CONTRACT_OK` is not transfer permission.

Evaluator: `apps/web/lib/roma/egress-gate.advisory.ts`.
