import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateExecutionTrace,
  parseExecutionTraceRequest,
  type ExecutionTraceRequest,
} from "./execution-trace.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/execution_trace.synthetic.json");

function loadRequest(): ExecutionTraceRequest {
  const parsed = parseExecutionTraceRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("ROMA-TRACE-002 execution trace (advisory)", () => {
  it("reconstructs a synthetic task sequence only as advisory and never exports", () => {
    const request = loadRequest();
    const verdict = evaluateExecutionTrace(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.reconstructed_sequence).toEqual([
      "session",
      "model.request",
      "tool.call",
      "tool.call",
    ]);
    expect(verdict.export_authorized).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("keeps propagated IDs across retry", () => {
    const request = loadRequest();
    const retry = request.spans.find((span) => span.retry_of === "span-tool");
    expect(retry?.attributes.execution_id).toBe(request.execution_id);
    expect(evaluateExecutionTrace(request).decision).toBe("CONTRACT_OK");
  });

  it("keeps cancelled, denied, and error outcomes distinguishable", () => {
    const request = loadRequest();
    const cancelled = evaluateExecutionTrace({
      ...request,
      outcome: "cancelled",
      spans: request.spans.map((span, index) =>
        index === 3 ? { ...span, outcome: "cancelled" } : span
      ),
    });
    const denied = evaluateExecutionTrace({
      ...request,
      outcome: "denied",
      spans: request.spans.map((span, index) =>
        index === 3 ? { ...span, outcome: "denied" } : span
      ),
    });
    expect(cancelled.decision).toBe("CONTRACT_OK");
    expect(denied.decision).toBe("CONTRACT_OK");
    expect(request.spans.some((span) => span.outcome === "error")).toBe(true);
  });

  it("denies export when a secret canary is present", () => {
    const request = loadRequest();
    const verdict = evaluateExecutionTrace({
      ...request,
      exported_text: `${request.exported_text} ${request.canary_value}`,
    });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons.join(" ")).toMatch(/canary/i);
    expect(verdict.export_authorized).toBe(false);
  });

  it("denies export when a secret canary is copied into allowlisted export attributes", () => {
    const request = loadRequest();
    const verdict = evaluateExecutionTrace({
      ...request,
      roma_policy_decision: `${request.roma_policy_decision} ${request.canary_value}`,
      export_attributes: {
        ...request.export_attributes,
        "roma.policy_decision": `${request.roma_policy_decision} ${request.canary_value}`,
      },
    });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons.join(" ")).toMatch(/canary/i);
    expect(verdict.export_authorized).toBe(false);
  });

  it("rejects empty or whitespace identity instead of treating the trace as complete", () => {
    const fixture = JSON.parse(
      readFileSync(fixturePath, "utf8")
    ) as Record<string, unknown>;
    expect(parseExecutionTraceRequest({ ...fixture, task_id: "   " })).toEqual({
      error: "task_id required",
    });
    expect(parseExecutionTraceRequest({ ...fixture, agent_id: "" })).toEqual({
      error: "agent_id required",
    });
    expect(parseExecutionTraceRequest({ ...fixture, environment: "\t" })).toEqual({
      error: "environment required",
    });
    const request = loadRequest();
    expect(evaluateExecutionTrace({ ...request, task_id: "" }).decision).toBe("INCOMPLETE");
    expect(evaluateExecutionTrace({ ...request, agent_id: "  " }).decision).toBe("INCOMPLETE");
  });

  it("denies prompt, payload, credential, or PII export and high-cardinality metric labels", () => {
    const request = loadRequest();
    expect(evaluateExecutionTrace({ ...request, include_prompt: true }).decision).toBe("DENY");
    expect(evaluateExecutionTrace({ ...request, include_credentials: true }).decision).toBe("DENY");
    expect(
      evaluateExecutionTrace({ ...request, metric_labels: ["execution_id"] }).decision
    ).toBe("DENY");
  });

  it("marks loss or sampling as incomplete and rejects sampled security audit", () => {
    const request = loadRequest();
    expect(evaluateExecutionTrace({ ...request, sampled: true }).decision).toBe("INCOMPLETE");
    expect(evaluateExecutionTrace({ ...request, loss_detected: true }).decision).toBe("INCOMPLETE");
    expect(evaluateExecutionTrace({ ...request, security_audit_sampled: true }).decision).toBe(
      "DENY"
    );
  });

  it("blocks collector outage and privileged work without mandatory durable audit", () => {
    const request = loadRequest();
    expect(evaluateExecutionTrace({ ...request, collector_available: false }).decision).toBe(
      "BLOCKED"
    );
    expect(
      evaluateExecutionTrace({
        ...request,
        privileged: true,
        mandatory_audit_available: false,
      }).decision
    ).toBe("BLOCKED");
  });

  it("does not treat missing native OTel as a ready integration", () => {
    const verdict = evaluateExecutionTrace({
      ...loadRequest(),
      native_otel_supported: false,
      claimed_ready_without_otel: true,
    });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.execute).toBe(false);
  });
});
