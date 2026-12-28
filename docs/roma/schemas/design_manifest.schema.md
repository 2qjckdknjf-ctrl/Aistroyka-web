# Schema: design_manifest (GROW-DESIGN-010)

**Schema ID:** `roma.schema.design_manifest`  
**Version:** `dsm_v1`  
**Stage:** R1 advisory design-system contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Pin approved AISTROYKA components, tokens, layout, navigation, accessibility, localization, and repo scope for UI tasks. Existing component reuse is the default. This slice is advisory. `CONTRACT_OK` is not execution, merge, or a claim that every older screen is already compliant.

## Sources

Allowed names in the fixture come from current repo sources: `docs/DESIGN_SYSTEM.md`, `apps/web/components/ui/index.ts`, `apps/web/app/design-tokens.css`, `apps/web/lib/design/*`, and `apps/web/i18n/routing.ts` (`en`/`ru`/`es`/`it`).

## Deny rules

1. Unknown or duplicate component → `DENY`.
2. Arbitrary token, ad-hoc style, or unknown layout/navigation → `DENY`.
3. New component, token mutation, or new navigation primitive without a task-and-version-scoped authorized exception → `DENY`.
4. Unauthorized exception, exception bound to another task, or exception bound to another task version → `DENY`.
5. Dropped accessibility or localization rule → `DENY`.
6. Stale or unknown manifest version → `DENY`.
7. Claiming that all older UI is already compliant → `DENY`.

JSON Schema: `design_manifest.schema.json`. Fixture: `docs/roma/fixtures/design_manifest.aistroyka.json`. Evaluator: `apps/web/lib/roma/design-manifest.advisory.ts`.
