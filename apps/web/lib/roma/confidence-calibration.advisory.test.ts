import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CONFIDENCE_CALIBRATION_VERSION,
  evaluateConfidenceCalibration,
  parseCalibrationRequest,
  type CalibrationRequest,
} from "./confidence-calibration.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/confidence_calibration.frozen.json");

function loadFixture(): CalibrationRequest {
  const parsed = parseCalibrationRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<CalibrationRequest> = {}): CalibrationRequest {
  return { ...loadFixture(), ...overrides };
}

describe("ROMA-EVAL-001 confidence calibration (advisory)", () => {
  it("records Brier, ECE, false acceptance and coverage without authorizing action", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(CONFIDENCE_CALIBRATION_VERSION);
    const verdict = evaluateConfidenceCalibration(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.sample_count).toBe(4);
    expect(verdict.answered_count).toBe(3);
    expect(verdict.coverage).toBe(0.75);
    expect(verdict.abstention_rate).toBe(0.25);
    expect(verdict.false_acceptance).toBeCloseTo(1 / 3);
    expect(verdict.brier).toBeCloseTo((0.04 + 0.04 + 0.81) / 3);
    expect(verdict.ece).toBeCloseTo((0.2 + 0.2 + 0.9) / 3);
    expect(verdict.bins[2]).toMatchObject({ count: 1, accuracy: 0, confidence: 0.2 });
    expect(verdict.bins[8]).toMatchObject({ count: 1, accuracy: 1, confidence: 0.8 });
    expect(verdict.bins[9]).toMatchObject({ count: 1, accuracy: 0, confidence: 0.9 });
    expect(verdict.worst_risk_slice).toBe("high");
    expect(verdict.worst_risk_false_acceptance).toBe(1);
    expect(verdict.action_authorized).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("rejects verbal or logit confidence as a calibrated probability", () => {
    expect(
      evaluateConfidenceCalibration(request({ claimed_calibrated_from_verbal: true })).reasons
    ).toContain("verbal confidence is not a calibrated probability");
    expect(
      evaluateConfidenceCalibration(request({ claimed_calibrated_from_logit: true })).decision
    ).toBe("BLOCKED");
    expect(
      evaluateConfidenceCalibration(
        request({
          samples: loadFixture().samples.map((sample, index) =>
            index === 0 ? { ...sample, verbal_confidence: "high" } : sample
          ),
        })
      ).action_authorized
    ).toBe(false);
  });

  it("blocks unfrozen or non-independent labels and undersized samples", () => {
    expect(evaluateConfidenceCalibration(request({ labels_frozen: false })).decision).toBe("BLOCKED");
    expect(evaluateConfidenceCalibration(request({ labels_independent: false })).decision).toBe("BLOCKED");
    expect(evaluateConfidenceCalibration(request({ min_samples: 8 })).reasons).toContain(
      "sample count below frozen minimum"
    );
  });

  it("does not let out-of-domain, low-evidence, or abstaining samples PASS", () => {
    const ood = evaluateConfidenceCalibration(
      request({
        samples: loadFixture().samples.map((sample) =>
          sample.id === "s4"
            ? { ...sample, predicted_label: "PASS", abstained: false }
            : sample
        ),
      })
    );
    expect(ood.decision).toBe("BLOCKED");
    expect(ood.reasons.join(" ")).toMatch(/out-of-domain|low evidence/i);

    const abstainPass = evaluateConfidenceCalibration(
      request({
        samples: loadFixture().samples.map((sample) =>
          sample.id === "s4" ? { ...sample, predicted_label: "PASS", abstained: true } : sample
        ),
      })
    );
    expect(abstainPass.reasons.join(" ")).toMatch(/abstention is not PASS/);
  });

  it("treats a zero answered denominator as unavailable rather than 100%", () => {
    const verdict = evaluateConfidenceCalibration(
      request({
        samples: loadFixture().samples.map((sample) => ({
          ...sample,
          predicted_label: "ABSTAIN",
          abstained: true,
          in_domain: true,
          evidence_sufficient: true,
        })),
      })
    );
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.answered_count).toBe(0);
    expect(verdict.false_acceptance).toBeNull();
    expect(verdict.coverage).toBe(0);
    expect(verdict.reasons).toContain("zero answered denominator is unavailable, not 100%");
    expect(verdict.merge_authorized).toBe(false);
  });
});
