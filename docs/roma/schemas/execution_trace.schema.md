# Schema: execution_trace (ROMA-TRACE-002)

**Schema ID:** `roma.schema.execution_trace`  
**Version:** `tr_v1`  
**Stage:** R1 advisory execution-trace contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Specify an OpenTelemetry-compatible execution-trace contract. The trace reconstructs session → model request → tool call → result. A separate ROMA evidence record remains the source of a verifiable verdict. A trace alone does not prove correctness. This slice is advisory. It does not export telemetry, start a collector, or change product authorization, merge, deploy, migrate, or publish.

## Required ROMA attributes

`roma.project_id`, `roma.requirement_id`, `roma.risk_level`, `roma.autonomy_level`, `roma.environment`, `roma.capability_digest`, `roma.approval_id`, `roma.policy_decision`, `roma.evidence_id`, `roma.policy_revision`. Custom namespace/version is preserved. Unknown cost is `null`, never `0`.

## Deny / block / incomplete

1. Prompt, response, tool payload, credentials, or PII in export → `DENY`.
2. Secret canary present in exported text, span payload, span attributes, or allowlisted export attributes → `DENY`. Empty or whitespace identity strings are rejected.
3. High-cardinality IDs as metric labels → `DENY`.
4. Sampled security audit → `DENY`.
5. Collector outage, or privileged action without mandatory durable audit → `BLOCKED`.
6. Loss or sampling → `INCOMPLETE`.
7. Missing reconstructed sequence, retry ID propagation, or distinguishable cancelled/denied/error outcomes → `INCOMPLETE`.
8. Missing native OTel cannot be claimed as a ready integration.
9. `CONTRACT_OK` is not export, execution, merge, or release permission.

JSON Schema: `execution_trace.schema.json`. Fixture: `docs/roma/fixtures/execution_trace.synthetic.json`. Evaluator: `apps/web/lib/roma/execution-trace.advisory.ts`.
