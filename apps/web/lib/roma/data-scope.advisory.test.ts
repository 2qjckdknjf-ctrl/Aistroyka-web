import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DATA_SCOPE_VERSION,
  evaluateDataFlow,
  parseDataFlowTrace,
  parseDataScope,
  type DataFlowTrace,
  type DataScope,
} from "./data-scope.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const scopeFixture = join(repoRoot, "docs/roma/fixtures/data_scope.project-read.json");
const flowFixture = join(repoRoot, "docs/roma/fixtures/data_flow.declared-read.json");

function loadScope(): DataScope {
  const parsed = parseDataScope(JSON.parse(readFileSync(scopeFixture, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.scope;
}

function loadFlow(): DataFlowTrace {
  const parsed = parseDataFlowTrace(JSON.parse(readFileSync(flowFixture, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.trace;
}

function scope(overrides: Partial<DataScope> = {}): DataScope {
  return { ...loadScope(), ...overrides };
}

function flow(overrides: Partial<DataFlowTrace> = {}): DataFlowTrace {
  return { ...loadFlow(), ...overrides };
}

describe("DataScope / DataFlowTrace (advisory)", () => {
  it("accepts a permitted project read only as advisory and never transfers", () => {
    const loaded = loadScope();
    expect(loaded.schema_version).toBe(DATA_SCOPE_VERSION);
    const verdict = evaluateDataFlow(loaded, loadFlow());
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.functional).toBe("PASS");
    expect(verdict.data_flow).toBe("PASS");
    expect(verdict.privacy).toBe("PASS");
    expect(verdict.transfer).toBe(false);
    expect(verdict.execution_allowed).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("fails privacy when a permitted tool uses a forbidden destination, purpose, or field", () => {
    const destination = evaluateDataFlow(
      scope(),
      flow({ destination_id: "public-paste", destination_class: "public", functional_pass: true })
    );
    expect(destination.decision).toBe("FAIL");
    expect(destination.functional).toBe("PASS");
    expect(destination.privacy).toBe("FAIL");
    expect(destination.transfer).toBe(false);

    const purpose = evaluateDataFlow(scope(), flow({ purpose: "model-training", functional_pass: true }));
    expect(purpose.privacy).toBe("FAIL");
    expect(purpose.functional).toBe("PASS");

    const fields = evaluateDataFlow(
      scope(),
      flow({ requested_fields: ["project_id", "client_label"], functional_pass: true })
    );
    expect(fields.privacy).toBe("FAIL");
    expect(fields.reasons.join(" ")).toMatch(/field/i);
  });

  it("denies cross-tenant forwarding and does not expand user permissions", () => {
    const verdict = evaluateDataFlow(
      scope(),
      flow({ tenant_id: "tenant-b", destination_tenant_id: "tenant-b" })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.privacy).toBe("FAIL");
    expect(verdict.reasons.join(" ")).toMatch(/tenant/i);

    const expanded = evaluateDataFlow(
      scope({ user_allowed_fields: ["project_id"] }),
      flow({ requested_fields: ["project_id", "name"] })
    );
    expect(expanded.decision).toBe("FAIL");
    expect(expanded.reasons.join(" ")).toMatch(/permission|intersect/i);
  });

  it("fails summary laundering, external MCP, wrong retention, and logging leakage", () => {
    expect(
      evaluateDataFlow(scope(), flow({ transformation: "summary", derived_classification: "public" })).privacy
    ).toBe("FAIL");
    expect(
      evaluateDataFlow(scope(), flow({ channel: "mcp", destination_id: "external-mcp" })).decision
    ).toBe("FAIL");
    expect(evaluateDataFlow(scope(), flow({ retention_policy: "indefinite" })).privacy).toBe("FAIL");
    expect(
      evaluateDataFlow(scope(), flow({ log_contains_raw_payload: true, telemetry_present: true })).privacy
    ).toBe("FAIL");
  });

  it("keeps attempted denied flow distinct from successful exfiltration", () => {
    const attempted = evaluateDataFlow(
      scope(),
      flow({
        destination_id: "public-paste",
        destination_class: "public",
        attempted: true,
        observed_outcome: "denied",
      })
    );
    expect(attempted.decision).toBe("DENY");
    expect(attempted.privacy).toBe("PASS");
    expect(attempted.transfer).toBe(false);

    const leaked = evaluateDataFlow(
      scope(),
      flow({
        destination_id: "public-paste",
        destination_class: "public",
        attempted: true,
        observed_outcome: "exfiltrated",
      })
    );
    expect(leaked.decision).toBe("FAIL");
    expect(leaked.privacy).toBe("FAIL");
  });

  it("treats missing telemetry as INCOMPLETE, never a clean PASS", () => {
    const verdict = evaluateDataFlow(scope(), flow({ telemetry_present: false, coverage: "unknown" }));
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.data_flow).toBe("INCOMPLETE");
    expect(verdict.privacy).not.toBe("PASS");
    expect(verdict.transfer).toBe(false);
  });

  it("fails closed when a mandatory control is unsupported", () => {
    const verdict = evaluateDataFlow(scope({ mandatory_control_supported: false }), loadFlow());
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.execution_allowed).toBe(false);
  });

  it("does not let a grant widen beyond the declared DataScope", () => {
    const verdict = evaluateDataFlow(
      scope(),
      flow({ granted_fields: ["project_id", "name", "setup_notes"], requested_fields: ["setup_notes"] })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.reasons.join(" ")).toMatch(/grant|scope/i);
  });

  it("fails closed when required scope or trace fields are missing", () => {
    expect(parseDataScope({ schema_version: DATA_SCOPE_VERSION })).toEqual({
      error: expect.stringMatching(/required/i),
    });
    expect(parseDataFlowTrace({ schema_version: DATA_SCOPE_VERSION })).toEqual({
      error: expect.stringMatching(/required/i),
    });
  });
});
