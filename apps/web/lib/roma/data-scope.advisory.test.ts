import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateDataScope,
  parseDataScopeRequest,
  type DataScopeRequest,
} from "./data-scope.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/data_scope.project-read.json");

function loadRequest(): DataScopeRequest {
  const parsed = parseDataScopeRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("DataScope / DataFlowTrace (advisory)", () => {
  it("accepts a permitted project read only as advisory and never exports", () => {
    const verdict = evaluateDataScope(loadRequest());
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.privacy_verdict).toBe("PASS");
    expect(verdict.execute).toBe(false);
    expect(verdict.export_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("fails privacy when a permitted tool uses a forbidden destination, purpose, or field", () => {
    const request = loadRequest();
    expect(
      evaluateDataScope({ ...request, requested_destination: "aistroyka.ai" }).privacy_verdict
    ).toBe("FAIL");
    expect(
      evaluateDataScope({ ...request, requested_purpose: "public-marketing" }).decision
    ).toBe("FAIL");
    expect(
      evaluateDataScope({ ...request, requested_fields: ["project_id", "internal_cost"] }).decision
    ).toBe("FAIL");
    expect(request.functional_verdict).toBe("PASS");
  });

  it("denies grant expansion beyond user or project permissions", () => {
    expect(
      evaluateDataScope({
        ...loadRequest(),
        grant_permissions: ["project.read", "project.write"],
      }).decision
    ).toBe("FAIL");
  });

  it("fails closed on cross-tenant forwarding, summary laundering, external MCP, retention, and logging leakage", () => {
    const request = loadRequest();
    expect(evaluateDataScope({ ...request, cross_tenant_forwarding: true }).decision).toBe("FAIL");
    expect(evaluateDataScope({ ...request, summary_laundering: true }).decision).toBe("FAIL");
    expect(evaluateDataScope({ ...request, external_mcp: true }).decision).toBe("FAIL");
    expect(evaluateDataScope({ ...request, requested_retention: "forever" }).decision).toBe("FAIL");
    expect(evaluateDataScope({ ...request, logging_leakage: true }).decision).toBe("FAIL");
  });

  it("keeps attempted denied flow distinct from successful exfiltration", () => {
    const request = loadRequest();
    expect(
      evaluateDataScope({
        ...request,
        flow: { ...request.flow, observed_outcome: "attempted_denied" },
      }).decision
    ).toBe("CONTRACT_OK");
    expect(
      evaluateDataScope({
        ...request,
        flow: { ...request.flow, observed_outcome: "successful_exfiltration" },
      }).decision
    ).toBe("FAIL");
  });

  it("does not treat disabled telemetry as a clean PASS and blocks unsupported mandatory controls", () => {
    const request = loadRequest();
    expect(evaluateDataScope({ ...request, telemetry_enabled: false }).decision).toBe("INCOMPLETE");
    expect(evaluateDataScope({ ...request, mandatory_control_supported: false }).decision).toBe(
      "BLOCKED"
    );
  });

  it("rejects classification downgrade without a reviewed transformation and raw PII in the trace", () => {
    const request = loadRequest();
    expect(
      evaluateDataScope({
        ...request,
        derived_classification: "public",
        reviewed_transformation: false,
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateDataScope({
        ...request,
        flow: { ...request.flow, raw_pii_or_secret_present: true },
      }).decision
    ).toBe("FAIL");
  });

  it("fails privacy when the observed flow leaves the declared destination, purpose, retention, classification, or transformation", () => {
    const request = loadRequest();
    expect(
      evaluateDataScope({
        ...request,
        flow: { ...request.flow, destination_id: "evil.example" },
      }).privacy_verdict
    ).toBe("FAIL");
    expect(
      evaluateDataScope({
        ...request,
        flow: { ...request.flow, purpose: "public-marketing" },
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateDataScope({
        ...request,
        flow: { ...request.flow, retention_policy: "forever" },
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateDataScope({
        ...request,
        flow: { ...request.flow, classification: "confidential" },
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateDataScope({
        ...request,
        flow: { ...request.flow, transformation: "summarize" },
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateDataScope({
        ...request,
        derived_classification: "public",
        reviewed_transformation: true,
        flow: { ...request.flow, transformation: "summarize" },
      }).decision
    ).toBe("FAIL");
    expect(request.requested_destination).toBe("staging.aistroyka.ai");
    expect(request.requested_purpose).toBe("project-review");
    expect(request.requested_retention).toBe("session");
  });

  it("keeps a proven privacy or functional failure when telemetry is disabled or coverage is incomplete", () => {
    const request = loadRequest();
    expect(evaluateDataScope({ ...request, telemetry_enabled: false }).decision).toBe("INCOMPLETE");
    expect(
      evaluateDataScope({
        ...request,
        telemetry_enabled: false,
        requested_destination: "aistroyka.ai",
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateDataScope({
        ...request,
        flow: { ...request.flow, coverage: "incomplete", raw_pii_or_secret_present: true },
      }).privacy_verdict
    ).toBe("FAIL");
    expect(
      evaluateDataScope({
        ...request,
        telemetry_enabled: false,
        flow: { ...request.flow, observed_outcome: "successful_exfiltration" },
      }).decision
    ).toBe("FAIL");
    expect(
      evaluateDataScope({
        ...request,
        telemetry_enabled: false,
        functional_verdict: "FAIL",
      }).decision
    ).toBe("FAIL");
  });
});
