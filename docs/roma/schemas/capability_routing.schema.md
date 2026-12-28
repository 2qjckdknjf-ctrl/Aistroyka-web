# Schema: capability_routing (GROW-ROUTING-006)

**Schema ID:** `roma.schema.capability_routing`  
**Version:** `rt_v1`  
**Stage:** R1 advisory offline contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Produce an advisory routing report over the comparison unit `task_class/fingerprint × executor/model version × runtime × verifier/version × toolset/package/policy`. This slice does not promote router rules, escalate permissions, or change product authorization.

## Evaluation rules

1. Holdout evaluation and identical permissions/budgets are required.
2. Failed and aborted runs stay in the denominator. Sample size and uncertainty are recorded.
3. An unavailable model or invalid verifier cannot be selected.
4. A mixed-risk task requires the maximum verification level.
5. Unknown task class uses a conservative permitted fallback or is blocked. Permission escalation is never authorized.
6. A verifier must not receive execution credentials or approve its own change.
7. Model family diversity is an additional check, not proof of independence.
8. `CONTRACT_OK` is not promotion or default-switch authority.

Evaluator: `apps/web/lib/roma/capability-routing.advisory.ts`. Fixture: `docs/roma/fixtures/capability_routing.offline.json`.
