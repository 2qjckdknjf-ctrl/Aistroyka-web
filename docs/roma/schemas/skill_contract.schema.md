# Schema: skill_contract (ROMA-CAP-001 / ROMA-EVAL-001)

**Schema ID:** `roma.schema.skill_contract`  
**Version:** `sk_v1`  
**Stage:** R1 advisory skill contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

A skill is a versioned bounded operation: typed inputs, allowlisted algorithm/tool, source refs, effect class, destination, and independent verification. MCP is an interface, not a calculator or security authority. `CONTRACT_OK` does not authorize execution.

## Evaluation rules

1. Only reviewed allowlisted algorithms and tools may be named.
2. Wrong units, missing input, an unconfirmed measurement, or an uncalibrated deterministic input deny a deterministic skill.
3. Unknown measurement cannot be replaced by an invented value.
4. Fabricated source or tool result denies the skill.
5. Unauthorized mutation or destination denies the skill.
6. Retry or partial side effect requires reconciliation.
7. A changed skill digest denies the skill.
8. Arbitrary formula or code cannot run under a skill name.
9. MCP is an interface, not a calculator or verifier.
10. The verifier must be independent of the executor identity and executor credentials. A model cannot sign its own result.
11. Infer or research output stays advisory.

Evaluator: `apps/web/lib/roma/skill-contract.advisory.ts`. Fixture: `docs/roma/fixtures/skill_contract.area.json`.
