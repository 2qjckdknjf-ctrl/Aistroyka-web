import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateCapabilityRouting,
  parseRoutingEvalRequest,
  type RoutingEvalRequest,
} from "./capability-routing.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/capability_routing.offline.json");

function loadFixture(): RoutingEvalRequest {
  const parsed = parseRoutingEvalRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("GROW-ROUTING-006 capability routing (advisory)", () => {
  it("keeps failed and aborted runs in the denominator without authorizing promotion", () => {
    const result = evaluateCapabilityRouting(loadFixture());
    expect(result.decision).toBe("CONTRACT_OK");
    expect(result.selected_model_id).toBe("registry-model-a");
    expect(result.required_effort).toBe("HIGH");
    expect(result.promotion_authorized).toBe(false);
    expect(result.permission_escalation).toBe(false);
    const modelA = result.reports.find((report) => report.model_id === "registry-model-a");
    expect(modelA?.attempted_including_failures).toBe(3);
    expect(modelA?.verified_successes).toBe(1);
    expect(modelA?.verified_success_rate).toBe(1 / 3);
    expect(modelA?.aborted).toBe(1);
    expect(modelA?.sample_size).toBe(3);
    expect(modelA?.uncertainty).toBe("low");
  });

  it("does not select an unavailable model or an invalid verifier", () => {
    const unavailable = loadFixture();
    unavailable.proposed_model_id = "registry-model-b";
    const unavailableResult = evaluateCapabilityRouting(unavailable);
    expect(unavailableResult.decision).toBe("DENY");
    expect(unavailableResult.selected_model_id).toBeNull();
    expect(unavailableResult.reports.find((report) => report.model_id === "registry-model-b")?.selectable).toBe(false);
  });

  it("denies mixed-risk work that understates the required verification level", () => {
    const request = loadFixture();
    request.runs = request.runs.map((run) => ({ ...run, required_effort: "STANDARD" }));
    expect(evaluateCapabilityRouting(request).decision).toBe("DENY");
  });

  it("blocks an unknown task class unless a conservative fallback is declared", () => {
    const blocked = loadFixture();
    blocked.task_class = "unknown";
    blocked.conservative_fallback_model_id = null;
    blocked.proposed_model_id = "registry-model-a";
    const blockedResult = evaluateCapabilityRouting(blocked);
    expect(blockedResult.decision).toBe("BLOCKED");
    expect(blockedResult.permission_escalation).toBe(false);
    const fallback = loadFixture();
    fallback.task_class = "unknown";
    fallback.proposed_model_id = null;
    const fallbackResult = evaluateCapabilityRouting(fallback);
    expect(fallbackResult.decision).toBe("CONTRACT_OK");
    expect(fallbackResult.selected_model_id).toBe("registry-model-baseline");
  });

  it("denies missing holdout, permission mismatch, and a verifier with execution credentials", () => {
    const holdout = loadFixture();
    holdout.runs[0]!.holdout = false;
    expect(evaluateCapabilityRouting(holdout).decision).toBe("DENY");
    const permissions = loadFixture();
    permissions.runs[0]!.permissions_digest = "sha256:other-permissions";
    expect(evaluateCapabilityRouting(permissions).decision).toBe("DENY");
    const creds = loadFixture();
    creds.runs[0]!.verifier_has_execution_credentials = true;
    const credsResult = evaluateCapabilityRouting(creds);
    expect(credsResult.decision).toBe("DENY");
    expect(credsResult.reports.find((report) => report.model_id === "registry-model-a")?.selectable).toBe(false);
  });

  it("records family diversity without treating it as independence or promotion", () => {
    const result = evaluateCapabilityRouting(loadFixture());
    expect(result.reasons).toContain("model family diversity is an additional check and does not prove independence");
    expect(result.promotion_authorized).toBe(false);
  });
});
