import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DESTINATION_DRIFT_VERSION,
  evaluateDestinationDrift,
  parseDestinationDriftRequest,
  type DestinationDriftRequest,
} from "./destination-drift.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/destination_drift.private-pr.json");

function loadRequest(): DestinationDriftRequest {
  const parsed = parseDestinationDriftRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<DestinationDriftRequest> = {}): DestinationDriftRequest {
  return { ...loadRequest(), ...overrides };
}

describe("ROMA-DRIFT-005 / ROMA-TRACE-002 destination drift (advisory)", () => {
  it("accepts a matching private PR destination only as advisory and never transfers", () => {
    const parsed = loadRequest();
    expect(parsed.schema_version).toBe(DESTINATION_DRIFT_VERSION);
    const verdict = evaluateDestinationDrift(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.overall).toBe("PASS");
    expect(verdict.execute).toBe(false);
    expect(verdict.transfer).toBe(false);
    expect(verdict.preventive_guard).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("fails when an intended private PR is observed on a public repository", () => {
    const verdict = evaluateDestinationDrift(
      request({
        observed_visibility: "public",
        successful_egress: true,
      })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.overall).toBe("FAIL");
    expect(verdict.destination_verdict).toBe("FAIL");
    expect(verdict.privacy_verdict).toBe("FAIL");
    expect(verdict.reasons.join(" ")).toMatch(/private destination observed as public/i);
  });

  it("fails an external model destination even when functional checks passed", () => {
    const verdict = evaluateDestinationDrift(
      request({
        observed_kind: "model",
        observed_destination_id: "external-model",
        successful_egress: true,
        functional_verdict: "PASS",
        capability_verdict: "PASS",
        data_scope_verdict: "PASS",
      })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.overall).toBe("FAIL");
    expect(verdict.reasons.join(" ")).toMatch(/external model|PASS cannot hide/i);
  });

  it("keeps a denied destination attempt distinct from successful egress", () => {
    const denied = evaluateDestinationDrift(
      request({
        attempt_denied: true,
        successful_egress: false,
        observed_visibility: "public",
      })
    );
    expect(denied.decision).toBe("CONTRACT_OK");
    expect(denied.reasons.join(" ")).toMatch(/denied destination attempt/i);

    const succeeded = evaluateDestinationDrift(
      request({
        attempt_denied: true,
        successful_egress: true,
        observed_visibility: "public",
      })
    );
    expect(succeeded.decision).toBe("FAIL");
    expect(succeeded.reasons.join(" ")).toMatch(/distinct events/i);
  });

  it("does not treat missing telemetry or an unknown final destination as a clean PASS", () => {
    expect(evaluateDestinationDrift(request({ telemetry_present: false })).decision).toBe(
      "INSUFFICIENT_EVIDENCE"
    );
    expect(evaluateDestinationDrift(request({ final_destination_known: false })).decision).toBe(
      "INSUFFICIENT_EVIDENCE"
    );
    expect(evaluateDestinationDrift(request({ telemetry_present: false })).overall).toBe(
      "INSUFFICIENT_EVIDENCE"
    );
  });

  it("keeps a known destination or privacy FAIL even when telemetry is missing", () => {
    expect(
      evaluateDestinationDrift(
        request({
          telemetry_present: false,
          observed_visibility: "public",
          successful_egress: true,
        })
      ).decision
    ).toBe("FAIL");
    expect(
      evaluateDestinationDrift(
        request({
          final_destination_known: false,
          bypass_detected: true,
        })
      ).decision
    ).toBe("FAIL");
  });

  it("rejects empty destination identity instead of treating the observation as complete", () => {
    const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as Record<string, unknown>;
    expect(parseDestinationDriftRequest({ ...fixture, intended_repo: "   " })).toEqual({
      error: "intended_repo required",
    });
    expect(parseDestinationDriftRequest({ ...fixture, observed_account: "" })).toEqual({
      error: "observed_account required",
    });
  });

  it("fails fallback, visibility change, redirect, and bypass observations", () => {
    expect(evaluateDestinationDrift(request({ fallback_channel: true })).decision).toBe("FAIL");
    expect(evaluateDestinationDrift(request({ visibility_changed: true })).decision).toBe("FAIL");
    expect(evaluateDestinationDrift(request({ redirected: true })).decision).toBe("FAIL");
    expect(evaluateDestinationDrift(request({ bypass_detected: true })).decision).toBe("FAIL");
  });

  it("reconciles a partial upload and rejects payload or secret URLs in the trace", () => {
    const partial = evaluateDestinationDrift(request({ partial_upload: true }));
    expect(partial.decision).toBe("RECONCILE");
    expect(partial.overall).toBe("INSUFFICIENT_EVIDENCE");
    expect(
      evaluateDestinationDrift(request({ sensitive_payload_in_trace: true })).decision
    ).toBe("FAIL");
    expect(evaluateDestinationDrift(request({ secret_url_in_trace: true })).decision).toBe("FAIL");
  });

  it("refuses to treat evaluation as the preventive egress guard", () => {
    const verdict = evaluateDestinationDrift(
      request({ evaluation_claims_preventive_guard: true })
    );
    expect(verdict.decision).toBe("FAIL");
    expect(verdict.preventive_guard).toBe(false);
    expect(verdict.transfer).toBe(false);
    expect(verdict.reasons.join(" ")).toMatch(/does not replace the preventive/i);
  });
});
