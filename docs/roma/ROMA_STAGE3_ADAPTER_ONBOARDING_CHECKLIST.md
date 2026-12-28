# ROMA Stage 3 adapter onboarding checklist

**Stage:** 2D exit artifact  
**Status:** advisory checklist only  
**Parent:** [ROMA_ROADMAP.md](./ROMA_ROADMAP.md), [ROMA_SCHEMA_INDEX.md](./ROMA_SCHEMA_INDEX.md)

This checklist is the Stage 2D publication required before Stage 3 adapter design. It does not start adapters, change product authorization, or create a merge/deploy gate.

## Before an adapter consumes a ROMA contract

1. Identify the `IF-*` interface in [ROMA_INTERFACE_CONFORMANCE_MATRIX.md](./ROMA_INTERFACE_CONFORMANCE_MATRIX.md).
2. Pin the markdown schema and matching JSON Schema from [ROMA_SCHEMA_INDEX.md](./ROMA_SCHEMA_INDEX.md).
3. Run local machine validation:

```bash
bun run --cwd apps/web test lib/roma/schema-validate.test.ts
bun apps/web/lib/roma/schema-validate.cli.ts
```

4. Confirm Stage 2B markdown fixtures and machine JSON copies both pass.
5. Keep ADR-0007: intelligence remains recommendation-only. Schema `ok` is not merge, deploy, or execution permission.
6. Keep existing product auth, tenant isolation, and customer-finance boundaries unchanged.
7. Treat missing, stale, or invalid artifacts as `INCOMPLETE` / `UNKNOWN`, never silent `PASS`.
8. Do not add a production CI blocker from Stage 2D validation.

## Adapter-specific first checks

| Adapter | First contract | Must not claim |
|---------|----------------|----------------|
| WEB | `run_plan` + existing Playwright/e2e inventory | Stage 3 T1 nightly green |
| BCK | `evidence_bundle` + `/api/v1` contract refs | Full route sweep |
| SEC | finance denylist + `risk_manifest` RT-Critical modules | Customer-visible internal finance |
| AISTROYKA Project Adapter | inventory snapshot + credential **profile names** only | Secret values in fixtures or traces |

## Out of scope for this checklist

- Runtime adapter implementation
- Production deploy, hosted migration, or store publication
- Autonomous merge or privileged execution
