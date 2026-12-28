# Schema: attack_graph (ROMA-VER-009 / ROMA-INC-001)

**Schema ID:** `roma.schema.attack_graph`  
**Version:** `ag_v1`  
**Stage:** R1 advisory exploitable-path contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Require a security finding to show an exploitable path `asset → permission → tool → egress`. CVE count or severity alone is not an exploitable path. This slice is advisory. It does not authorize merge, deploy, migrate, publish, or change product permissions.

## Advisory evaluation

1. Tenant mismatch → `DENY`.
2. CVE count or severity without a complete path → `INCOMPLETE`.
3. Missing `asset`, `permission`, `tool`, or `egress` hop → `INCOMPLETE`.
4. Unknown hop status → `UNKNOWN`.
5. Complete present path → `CONTRACT_OK` with `exploitable_path=true`.
6. `merge_authorized` and `execute` stay false.

JSON Schema: `attack_graph.schema.json`. Fixture: `docs/roma/fixtures/attack_graph.complete.json`. Evaluator: `apps/web/lib/roma/attack-graph.advisory.ts`.
