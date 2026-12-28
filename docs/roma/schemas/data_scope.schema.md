# Schema: data_scope / data_flow (DataScope)

**Schema ID:** `roma.schema.data_scope`  
**Version:** `ds_v1`  
**Stage:** R1 advisory DataScope and DataFlowTrace  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

A DataScope binds tenant, project, resource class, classification, fields, operations, purpose, recipients, destinations, transformations, and retention. A grant intersects user/project permissions and never widens them. DataFlowTrace compares declared, granted, and observed flow. This slice is advisory. It does not change product authorization, transfer data, merge, deploy, migrate, or publish.

## Deny / fail / incomplete

1. Functional PASS with a forbidden destination, purpose, or field is a privacy `FAIL`.
2. Cross-tenant forwarding, summary laundering, external MCP, wrong retention, and logging leakage fail closed.
3. Attempted denied flow is distinct from successful exfiltration.
4. Missing telemetry or unknown coverage is `INCOMPLETE`, never a clean PASS.
5. Unsupported mandatory control → `BLOCKED`.
6. `CONTRACT_OK` is not transfer, execution, merge, or release permission.

Evaluator: `apps/web/lib/roma/data-scope.advisory.ts`. Fixtures: `docs/roma/fixtures/data_scope.project-read.json`, `docs/roma/fixtures/data_flow.declared-read.json`.
