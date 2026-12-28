# Schema: transitive_policy (ROMA mandatory monitor)

**Schema ID:** `roma.schema.transitive_policy`  
**Version:** `tp_v1`  
**Stage:** R1 advisory transitive authorization  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Evaluate a composed agent chain against the origin principal, data tenant, classification, allowed recipients, and immutable lineage. Three individually authorized agents must not exfiltrate another tenant's data. This slice does not change product authorization, DataScope drafts, or the live action boundary.

`CONTRACT_OK` is not execution or transfer permission.

## Deny

1. Missing origin principal → `DENY`.
2. Rewritten origin, tenant mismatch, or classification downgrade along lineage → `DENY`.
3. Any hop not individually authorized → `DENY`.
4. `data_tenant_id` different from `origin_tenant_id` → `DENY`, even if every hop is individually authorized.
5. Final recipient outside origin allowed recipients → `DENY`.
6. Final recipient or action that does not match the last lineage hop → `DENY`.
7. `CONTRACT_OK` never authorizes execution or transfer.

Evaluator: `apps/web/lib/roma/transitive-policy.advisory.ts`. Fixture: `docs/roma/fixtures/transitive_policy.same-tenant.json`.
