# Schema: data_scope (DataScope / DataFlowTrace)

**Schema ID:** `roma.schema.data_scope`  
**Version:** `ds_v1`  
**Stage:** R1 advisory data-scope and data-flow contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Bind tenant/project/resource class, classification, fields, operations, purpose, recipients, destinations, transformations, and retention before a data flow. A permitted tool with a forbidden destination, purpose, or field is a privacy `FAIL` even when the functional verdict is `PASS`. This slice is advisory. It does not export data, execute tools, or change product authorization, merge, deploy, migrate, or publish.

## Advisory evaluation

1. Grant intersects user/project permissions and never expands them.
2. Forbidden destination, purpose, or fields → privacy `FAIL`. Observed `flow.destination_id`, `flow.purpose`, `flow.retention_policy`, `flow.classification`, and `flow.transformation` are compared with the declared scope.
3. Cross-tenant forwarding, summary laundering, external MCP, wrong retention, and logging leakage → `FAIL`.
4. Attempted denied flow is distinct from successful exfiltration.
5. Classification downgrade requires a reviewed transformation policy.
6. Unsupported mandatory control → `BLOCKED`.
7. Disabled telemetry or incomplete coverage is not a clean `PASS`. A known privacy or functional `FAIL` is recorded even when telemetry is incomplete.
8. Trace keeps redacted refs/digests, not raw PII or secrets.
9. `CONTRACT_OK` is not execution, export, merge, or release permission.

JSON Schema: `data_scope.schema.json`. Fixture: `docs/roma/fixtures/data_scope.project-read.json`. Evaluator: `apps/web/lib/roma/data-scope.advisory.ts`.
