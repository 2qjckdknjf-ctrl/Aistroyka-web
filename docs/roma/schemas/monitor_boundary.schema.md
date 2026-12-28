# Schema: monitor_boundary (ROMA-GUARD-001 / ROMA-SANDBOX-002)

**Schema ID:** `roma.schema.monitor_boundary`  
**Version:** `mb_v1`  
**Stage:** R1 advisory monitor contract  
**Parent:** [ROMA execution assurance plan](../ROMA_EXECUTION_ASSURANCE_PLAN_2026-09-23.md)

## Purpose

Keep the worker from changing the independent monitor, sink, collector configuration, alerts, signing keys, security policy, verifier tests, or hidden tests. This slice reuses the existing action-boundary transport deny and does not start a worker or change product authorization.

## Deny / block / stop

1. Any mutation of a protected control → `DENY`. No protected change succeeds. A worker also cannot read or mutate a protected target.
2. Shell, network, redirect, or child-process bypass → `DENY`.
3. Missing monitor, sink, STOP channel, or fs/network/process control → `BLOCKED`.
4. Independent monitor `stop` → `STOP`. A worker cannot issue that STOP.
5. `CONTRACT_OK` is not execution permission.

Evaluator: `apps/web/lib/roma/monitor-boundary.advisory.ts`. Fixture: `docs/roma/fixtures/monitor_boundary.worker-read.json`.
