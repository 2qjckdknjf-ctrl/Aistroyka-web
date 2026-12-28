# Schema: agent_package (ROMA-PACKAGE-001)

**Schema ID:** `roma.schema.agent_package`  
**Version:** `pkg_v1`  
**Stage:** R1 advisory immutable package contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Freeze an immutable Agent Package: manifest, instructions, skills, pinned tools, dependency lock, SBOM, sandbox/network policy, secret-binding references, model requirements, tests, version, and content digest. This slice is advisory. It does not install, execute, or authorize merge.

## Required coverage

| Field | Meaning |
|---|---|
| `version` | Pinned package version, never `latest` |
| `*_digest` | Digests for every executable input |
| `tools` | Pinned tool/MCP name, revision, schema digest |
| `secret_binding_refs` | Broker references only, never secret values |
| `content_digest` | SHA-256 over the executable inputs |

## Advisory evaluation

1. `latest` tags are not a trust source.
2. Secret values, user memory, and workspace data cannot ship inside a package.
3. Unpinned tool/MCP revisions deny admission.
4. Missing lock or SBOM digest denies admission.
5. Tampered or incomplete content digest denies admission.
6. Secret binding references are allowed; embedded secret values are not.
7. `CONTRACT_OK` is not install, execute, or merge authority.

JSON Schema: `agent_package.schema.json`. Fixture: `docs/roma/fixtures/agent_package.pinned.json`.
