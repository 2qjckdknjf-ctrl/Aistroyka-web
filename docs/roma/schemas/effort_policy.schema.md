# Schema: effort_policy (ROMA-EFFORT-002)

**Schema ID:** `roma.schema.effort_policy`  
**Version:** `effort_v1`  
**Stage:** R1 advisory rubric  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Classify verification depth from the actual change, data surface, environment, and incident history. Effort adds review depth. It does not cancel required CI, tests, or reviewer gates, and it does not grant merge, deploy, or product authorization.

## Levels

| Level | Typical surface |
|---|---|
| `LIGHT` | Ordinary docs or UI copy |
| `STANDARD` | Bounded feature work |
| `HIGH` | Auth, API, RLS, security, migrations, policy docs |
| `CRITICAL` | Production infra or trading execution |

## Evaluation rules

1. Mixed changes use the maximum required depth.
2. Unknown surfaces escalate.
3. Rename or Markdown extension cannot hide a security or policy impact.
4. Docs with policy changes can be `HIGH` or `CRITICAL`.
5. An open critical incident escalates the classified depth.
6. Required CI and reviews always remain.
7. A different model or provider alone is not independence. The verifier needs a distinct identity and digest, and must not be the executor.
8. The verdict is advisory. `LIGHT` is not permission to skip CI.
9. Effort depth does not replace evidence. `FAIL`/`INCOMPLETE`/`STALE` evidence cannot receive advisory `PASS`. `HIGH`/`CRITICAL` also need an independent verifier. Advisory `PASS` is not merge authority.

JSON Schema: `effort_policy.schema.json`. Evaluator: `apps/web/lib/roma/effort-policy.advisory.ts`.
