# Schema: dependency_graph (GROW-AUDIT-007 / ROMA-VER-009)

**Schema ID:** `roma.schema.dependency_graph`  
**Version:** `dg_v1`  
**Artifact:** `dependency_graph.json`  
**Stage:** R1 advisory contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Map Requirement → code/config/schema/dependency/test with explicit edge certainty. A changed, deleted, transitive, dynamic, or unknown dependency marks affected evidence stale. A new green test run cannot clear that stale flag by itself.

This slice is **advisory**. It does not authorize merge, deploy, selective-test skipping, or product authorization changes. It indexes engineering artifacts only, not customer records. Construction Graph remains a product domain model and is not reused as this engineering graph.

## Required root fields

| Field | Type | Description |
|---|---|---|
| `schema_version` | string | `dg_v1` |
| `graph_id` | string | Stable graph id |
| `commit_sha` | string | Source SHA the graph claims |
| `generated_at` | string | ISO 8601 |
| `tool_version` | string | Producer version |
| `origin` | string | Producer identity |
| `nodes` | array | Typed nodes |
| `edges` | array | Directed dependency links |

## Node kinds

| `kind` | Meaning |
|---|---|
| `requirement` | Release/requirement id |
| `code` | Source file or module |
| `config` | Runtime or deploy config |
| `schema` | DB/schema/migration artifact |
| `dependency` | Lockfile or package dependency |
| `test` | Verification artifact |

Every node requires `id`, `kind`, `revision`, and `commit_sha`. `path` is optional. `deleted: true` marks a removed node.

## Edges

`from` depends on `to`. `certainty` is `certain` \| `uncertain` \| `dynamic` \| `unknown`. Uncertain, dynamic, or unknown edges force conservative revalidation.

## Advisory evaluation

1. Auth, config, lockfile, and schema changes invalidate evidence for transitively dependent requirements.
2. An unrelated change outside the requirement subgraph leaves that evidence current.
3. A deleted requirement or missing changed node cannot keep prior evidence current.
4. Unknown paths or uncertain edges require conservative revalidation of every requirement in the graph.
5. Every node `commit_sha` must match the graph `commit_sha`. An unbound node requires conservative revalidation.
6. A later green test rerun cannot clear stale evidence. Revalidation needs a fresh graph bound to the new SHA.
7. Evaluation is independent of event persistence or audit-sink availability.

JSON Schema: `dependency_graph.schema.json`. Fixture: `docs/roma/fixtures/dependency_graph.REQ-AUTH-PROJECT-001.json`.
