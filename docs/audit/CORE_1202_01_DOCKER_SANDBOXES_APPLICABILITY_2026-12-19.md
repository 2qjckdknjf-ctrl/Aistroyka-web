# CORE-1202-01 — Docker Sandboxes applicability inventory

**Date:** 2026-12-19  
**Baseline:** `origin/main` `27337cec`  
**Scope:** read-only host/repo inventory. No Docker install, no Sandboxes install, no credentialed kit launch.  
**CVE reference:** Sandboxes `>=0.43.0,<0.55.0` (fixed `0.55.0`). Engine/Desktop version is not a substitute.

## Denominator

| Host | Access this session | Verdict |
|---|---|---|
| Local Mac used by this worktree | Yes | **UNKNOWN** |
| GitHub-hosted CI runners (`ubuntu-latest`) | Workflow YAML only; runner filesystem not inventoried | **UNKNOWN** |
| Remote workers / other developer Macs | No access | **UNKNOWN** |

Unknown hosts stay UNKNOWN. Unblocked product work continues.

## Local Mac evidence (2026-12-19)

| Check | Result |
|---|---|
| Architecture | `arm64` |
| `/usr/local/bin/docker` | Present; Homebrew Docker CLI `29.5.3`; Mach-O **x86_64** |
| `docker version` | Exit 127, `bad CPU type in executable: docker` |
| Docker.app / OrbStack.app | Absent from `/Applications` |
| `colima` / `limactl` | Present; both x86_64; `colima version` exit 127, bad CPU type |
| `~/.lima` | Absent; no Lima `docker` instance |
| `/usr/local/bin/docker.lima` | Present as a shell wrapper; no running Lima docker VM observed |
| `sandbox` / `docker-sandbox` | Missing |
| `sandbox-pod` | Present; CocoaPods helper, fails with missing `cocoapods` gem — **not** Docker Sandboxes |
| Running docker/colima/orbstack processes | None observed |
| Tracked repo / root+web manifests | No Docker Sandboxes integration |

## Applicability

- Docker Sandboxes product/version/launch history on this Mac is **not proven present**.
- It is also **not proven absent**: an unexecutable x86 Docker CLI and leftover Homebrew Docker/Colima/Lima artifacts exist, and Sandboxes is a separate product from Engine/Desktop.
- Therefore this host is **UNKNOWN**, not `NOT_APPLICABLE`.
- No Sandboxes `>=0.43.0,<0.55.0` runtime was executed, so CVE-2026-136998 exposure is **NOT_TESTED**.
- Standard Docker/container/interpreter presence would still not be a complete security boundary.

## Stop gates

- Do not install Docker, Colima, Lima, or Sandboxes from this slice.
- Do not admit credentialed third-party kits on this host while Sandboxes applicability remains UNKNOWN.
- CI and remote-worker admission stay blocked for Sandboxes-dependent claims until those hosts are inventoried.

## Remaining

1. Inventory GitHub runner images actually used by AISTROYKA workflows.
2. Inventory any other Mac/remote worker that launches agent kits.
3. If Sandboxes is later found, pin `>=0.55.0` and re-check kit digest/destination binding at the credential-substitution boundary.
