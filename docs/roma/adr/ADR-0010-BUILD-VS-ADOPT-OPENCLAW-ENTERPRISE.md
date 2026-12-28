# ADR-0010: Build vs adopt OpenClaw Enterprise (GROW-ADOPT-SPIKE-005)

**Status:** Proposed  
**Date:** 2026-12-28  
**Deciders:** ROMA architecture (advisory spike; owner acceptance still required)  
**Related:** `ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md`, ADR-0007, ADR-0009

---

## Context

GROW-ADOPT-SPIKE-005 requires a timeboxed build-vs-adopt decision before duplicating generic control-plane code. The candidate named in the plan is OpenClaw Enterprise. News, vendor pages, and model claims are research inputs only. This spike did not install, clone for execution, deploy, or change product authorization.

Time/cost cap for this record: public GitHub API plus official project pages, read-only, no paid action.

## Evidence recorded

| Item | Observation |
|---|---|
| Official repo | `https://github.com/openclaw/openclaw-enterprise` |
| Exact commit | `826c58775ee6ce27229cd377b94cef0a8155577f` (`main` at read time; commit date 2026-12-27) |
| License at that commit | MIT (`LICENSE` blob `ae5a69f72611ccc093b2e097805395572938d2f7`, copyright 2026 OpenAI) |
| GitHub release | none (`releases/latest` 404) |
| Product maturity | official site: Pre-1.0, internal pilot workloads |
| Maintenance signal | default branch pushed 2026-12-28; 777 open issues at read time |
| Supply chain | source + `pnpm-lock.yaml` / `go.mod` present; no signed release attestation verified in this spike |
| Install/deploy | not performed |

Official concepts at the same commit describe a control plane with IAM, PostgreSQL audit records, Namespaces, Agent revisions, credential sources, and Compute Drivers. Those are vendor design claims, not AISTROYKA R2 integration evidence.

## Existing AISTROYKA / ROMA controls

AISTROYKA already owns tenant isolation (`tenant_id` RLS), product auth, protected CI/review, Cloudflare runtime, and advisory ROMA contracts. Product audit remains best-effort and is not a mandatory security sink. ROMA Intelligence stays recommendation-only (ADR-0007). Replacing these with a foreign control plane would change authorization and runtime ownership.

## Comparison

| Concern | AISTROYKA / ROMA today | OpenClaw Enterprise at `826c5877` | Spike verdict |
|---|---|---|---|
| Identity | Product auth + tenant membership; ROMA identity contracts remain advisory drafts | IAM Principals / ServicePrincipals claimed | Do not replace product identity |
| Tenancy | `tenant_id` RLS is the operational boundary | Namespace isolation claimed | Unverified against AISTROYKA tenants |
| Isolation | Existing host/sandbox/runtime gates; R2 not complete | Sandbox/harness model claimed | No local isolation proof |
| Events / DAG | Observer/scheduler contracts are advisory | Queued work in PostgreSQL claimed | Not a drop-in |
| Audit | Product best-effort; mandatory sink still gated | Audit records + sanitization claimed | Cannot satisfy ROMA-AUDIT-001 by declaration |
| Budgets | Advisory ledger contract | Not verified as aggregate fail-closed budget | Unknown |
| Export / exit | Git + current deploy chain | Source is public MIT; operational exit of a deployed control plane not tested | Exit unproven |
| Compatibility | Next.js / Cloudflare / Supabase | Kubernetes / OpenShell / Go control plane | High integration cost |

## Decision

**Build / keep the existing AISTROYKA + ROMA contracts. Do not adopt OpenClaw Enterprise as runtime.**

1. Do not install, deploy, or vendor OCE from this spike.
2. Do not weaken any P0 gate because a vendor claims tenancy, IAM, sandbox, or audit.
3. Reuse only public design ideas that already match ROMA contracts, after independent review.
4. A later isolated adapter remains blocked until R2 integration evidence, export/exit proof, and owner approval.
5. MIT licensing at the recorded commit is compatible with reading the source. License compatibility is not runtime adoption.

Unsupported or unverified controls stay explicit: mandatory audit completeness, credential containment, budget fail-closed behavior, tenant-boundary tests, and rollback of a foreign control plane.

## Consequences

- Advisory ROMA drafts remain the current R1 path.
- Product permissions, merge policy, and production deploy stay unchanged.
- Any future adopt proposal needs a new exact-commit review, not this ADR alone.
