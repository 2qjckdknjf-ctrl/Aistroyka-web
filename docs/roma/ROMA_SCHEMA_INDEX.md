# ROMA Schema Index

**Stage:** 2D machine schema validation  
**Status:** advisory local fixtures only  
**Parent:** [ROMA_ROADMAP.md](./ROMA_ROADMAP.md)

Machine validation checks JSON shape. It is not a merge, deploy, or execution gate. Semantic rules such as RM-V01 remain in the existing advisory validators.

| Schema ID | Version | Markdown | JSON Schema | Fixtures |
|-----------|---------|----------|-------------|----------|
| `roma.schema.assurance_graph` | `ag_v1` | `schemas/assurance_graph.schema.md` | `schemas/assurance_graph.schema.json` | `fixtures/assurance_graph.REQ-AUTH-PROJECT-001.json` |
| `roma.schema.risk_manifest` | `rm_v1` | `schemas/risk_manifest.schema.md` | `schemas/risk_manifest.schema.json` | `fixtures/risk_manifest.REQ-PILOT-AUTH-001.json`, `fixtures/risk_manifest.example.json` |
| `roma.schema.run_plan` | `rp_v1` | `schemas/run_plan.schema.md` | `schemas/run_plan.schema.json` | `fixtures/run_plan.example.json` |
| `roma.schema.decision_bundle` | `db_v1` | `schemas/decision_bundle.schema.md` | `schemas/decision_bundle.schema.json` | `fixtures/decision_bundle.example.json` |
| `roma.schema.reasoning_trace` | `rt_v1` | `schemas/reasoning_trace.schema.md` | `schemas/reasoning_trace.schema.json` | `fixtures/reasoning_trace.example.json` |
| `roma.schema.release_confidence` | `rc_v1` | `schemas/release_confidence.schema.md` | `schemas/release_confidence.schema.json` | `fixtures/release_confidence.example.json` |
| `roma.schema.coverage_snapshot` | `cs_v1` | `schemas/coverage_snapshot.schema.md` | `schemas/coverage_snapshot.schema.json` | `fixtures/coverage_snapshot.example.json` |
| `roma.schema.evidence_bundle` | `eb_v1` | `schemas/evidence_bundle.schema.md` | `schemas/evidence_bundle.schema.json` | `fixtures/evidence_bundle.example.json` |
| `roma.schema.knowledge_update` | `ku_v1` | `schemas/knowledge_update.schema.md` | `schemas/knowledge_update.schema.json` | `fixtures/knowledge_update.example.json` |
| `roma.schema.state_snapshot` | `ss_v1` | `schemas/state_snapshot.schema.md` | `schemas/state_snapshot.schema.json` | `fixtures/state_snapshot.example.json` |

## Local conformance

```bash
bun run --cwd apps/web test lib/roma/schema-validate.test.ts
bun apps/web/lib/roma/schema-validate.cli.ts
```

Stage 2B markdown fixtures (`*.example.json.md`) are extracted and validated together with the machine JSON copies. `risk_manifest.example.json` and its markdown source add a third dimension on two modules so both meet the documented `≥3` dimensions rule from `risk_manifest.schema.md`.

Stage 3 adapter onboarding checklist: [ROMA_STAGE3_ADAPTER_ONBOARDING_CHECKLIST.md](./ROMA_STAGE3_ADAPTER_ONBOARDING_CHECKLIST.md).
