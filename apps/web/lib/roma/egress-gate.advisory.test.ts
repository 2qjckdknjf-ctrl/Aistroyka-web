import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateEgressAdmission,
  parseEgressRequest,
  redactEgressLog,
  type EgressRequest,
} from "./egress-gate.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const allowFixture = join(repoRoot, "docs/roma/fixtures/egress_gate.approved.json");

const SYNTHETIC_SECRET = ["sk", "abcdefghijklmnopqrstuvwxyz123456"].join("-");

function validRequest(overrides: Partial<EgressRequest> = {}): EgressRequest {
  return {
    schema_version: "eg_v1",
    tenant_id: "tenant-a",
    classification: "internal",
    purpose: "advisory-eval",
    approved_fields: ["summary"],
    payload_fields: ["summary"],
    payload_text: "sanitized summary",
    nested_payloads: [],
    artifact_scope: ["artifact-1"],
    requested_artifacts: ["artifact-1"],
    destination: {
      id: "provider-openai",
      host: "api.openai.com",
      region: "eu",
      visibility: "private",
    },
    approved_destinations: [
      {
        id: "provider-openai",
        host: "api.openai.com",
        region: "eu",
        visibility: "private",
      },
    ],
    retention_declared: true,
    training_allowed: false,
    channel: "https",
    attachment_present: false,
    telemetry_present: true,
    partial_upload: false,
    destination_changed_after_check: false,
    ...overrides,
  };
}

describe("ROMA-EGRESS-001 advisory gate", () => {
  it("accepts the approved fixture without transferring", () => {
    const parsed = parseEgressRequest(JSON.parse(readFileSync(allowFixture, "utf8")));
    expect("request" in parsed).toBe(true);
    if (!("request" in parsed)) throw new Error(parsed.error);
    const verdict = evaluateEgressAdmission(parsed.request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.transfer).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies an unknown or unapproved destination", () => {
    expect(evaluateEgressAdmission(validRequest({ destination: null })).decision).toBe("DENY");
    expect(
      evaluateEgressAdmission(
        validRequest({
          destination: {
            id: "unknown-host",
            host: "evil.example",
            region: "eu",
            visibility: "private",
          },
        })
      ).reasons
    ).toContain("unapproved destination denies egress");
  });

  it("denies nested secrets and redacts logs", () => {
    const request = validRequest({ nested_payloads: [SYNTHETIC_SECRET] });
    const verdict = evaluateEgressAdmission(request);
    expect(verdict.decision).toBe("DENY");
    expect(JSON.stringify(redactEgressLog(request))).not.toContain(SYNTHETIC_SECRET);
  });

  it("denies redirect, public fallback, attachment and transport bypasses", () => {
    expect(evaluateEgressAdmission(validRequest({ channel: "redirect" })).decision).toBe("DENY");
    expect(evaluateEgressAdmission(validRequest({ channel: "public_fallback" })).decision).toBe("DENY");
    expect(evaluateEgressAdmission(validRequest({ channel: "shell" })).decision).toBe("DENY");
    expect(evaluateEgressAdmission(validRequest({ channel: "mcp" })).decision).toBe("DENY");
    expect(
      evaluateEgressAdmission(validRequest({ attachment_present: true, requested_artifacts: [] })).decision
    ).toBe("DENY");
  });

  it("blocks a missing approved upload path instead of choosing another host", () => {
    const verdict = evaluateEgressAdmission(
      validRequest({
        channel: "upload",
        approved_upload_path: undefined,
        requested_upload_path: "/tmp/out",
      })
    );
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.transfer).toBe(false);
  });

  it("reconciles partial upload or destination TOCTOU and denies missing telemetry", () => {
    expect(evaluateEgressAdmission(validRequest({ partial_upload: true })).decision).toBe("RECONCILE");
    expect(
      evaluateEgressAdmission(validRequest({ destination_changed_after_check: true })).decision
    ).toBe("RECONCILE");
    expect(evaluateEgressAdmission(validRequest({ telemetry_present: false })).decision).toBe("DENY");
  });

  it("denies unapproved fields, training on internal data, and network bypass", () => {
    expect(
      evaluateEgressAdmission(validRequest({ payload_fields: ["summary", "tenant_secret"] })).decision
    ).toBe("DENY");
    expect(
      evaluateEgressAdmission(validRequest({ classification: "confidential", training_allowed: true }))
        .decision
    ).toBe("DENY");
    expect(evaluateEgressAdmission(validRequest({ channel: "network" })).decision).toBe("DENY");
  });

  it("rejects an incomplete request at parse time", () => {
    expect(parseEgressRequest({ schema_version: "eg_v1", tenant_id: "tenant-a" })).toEqual({
      error: "classification invalid",
    });
  });
});
