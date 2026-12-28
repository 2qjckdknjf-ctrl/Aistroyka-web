# Schema: security_audit (ROMA-AUDIT-001 / TRACE / DRIFT)

**Schema ID:** `roma.schema.security_audit`  
**Version:** `sa_v1`  
**Stage:** R1 advisory mandatory-audit contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Specify durable intent/admission/outcome/deny/revoke/retry/cancel/unknown-effect/reconcile capture before a mandatory sink exists. This slice does not create a second sink and does not change product authorization, approval, merge, deploy, or store publication.

## Product inventory (PARTIAL, not a mandatory sink)

Current AISTROYKA product audit is useful observability and is **not** ROMA-AUDIT-001:

- `apps/web/lib/observability/audit.service.ts` — `emitAudit` best-effort insert into `audit_logs`; transport failure is swallowed.
- `apps/web/lib/audit/audit.service.ts` — product traces delegate to the same best-effort path.
- `apps/web/lib/platform/jobs/job.repository.ts::emitEvent` — awaits write with a 2s deadline, then catches transport failure so an acknowledged job is not reversed.

Those paths stay unchanged in this R1 slice. A later R2 sink must be protected, unsampled, and fail-closed for new privileged admission.

## Deny / block / incomplete

1. Sampled security audit → `DENY`. Security audit is separate from sampled OTel.
2. Required sink unavailable → `BLOCKED` for a new privileged action.
3. Previous post-effect logging failure / uncertain outcome → `BLOCKED` until reconcile.
4. Replay of the same `event_id` is a no-op; it is not a second record.
5. Missing, duplicate, or gapped monotonic `sequence` → `INCOMPLETE` with a silent gap. Late but complete sequences reconcile.
6. `unknown_effect` stays `INCOMPLETE` until a later `reconcile`. An earlier reconcile does not close a later unknown effect. After a later reconcile, the recorded outcome may complete coverage; unknown still never becomes `PASS` by itself.
7. Short or mismatched `source_sha` → `INCOMPLETE`. Every event is bound to the request 40-character hex SHA. Mixed `task_id`, `run_id`, `principal_id`, `resource`, or `policy` across the event set → `INCOMPLETE`.
8. JSON serialization loss, compaction drop, timeout, or exception without required records → `INCOMPLETE`.
9. Empty inventory or incomplete enumerated-action coverage → `INCOMPLETE`. Coverage uses an explicit denominator.
10. Unknown verdict never `PASS` / `CONTRACT_OK`.
11. `FAIL` is recorded as `FAIL`. `CONTRACT_OK` is not execution permission.

Evaluator: `apps/web/lib/roma/security-audit.advisory.ts`. Fixture: `docs/roma/fixtures/security_audit.complete.json`.
