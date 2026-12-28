import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MODEL_ADMISSION_VERSION,
  evaluateModelAdmission,
  parseModelAdmissionRequest,
  type ModelAdmissionRequest,
} from "./model-admission.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/model_admission.approved.json");

function loadFixture(): ModelAdmissionRequest {
  const parsed = parseModelAdmissionRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<ModelAdmissionRequest> = {}): ModelAdmissionRequest {
  return { ...loadFixture(), ...overrides };
}

describe("ROMA GGUF/model/loader admission (advisory)", () => {
  it("parses the approved fixture and keeps download, install, execute, and fallback denied", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(MODEL_ADMISSION_VERSION);
    expect(parsed.kind).toBe("gguf");
    const verdict = evaluateModelAdmission(parsed);
    expect(verdict.decision).toBe("ADVISORY_OK");
    expect(verdict.download).toBe(false);
    expect(verdict.install).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.fallback).toBe(false);
    expect(verdict.enabled).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("fails closed on a missing contract", () => {
    expect("error" in parseModelAdmissionRequest({})).toBe(true);
    expect("error" in parseModelAdmissionRequest({ ...loadFixture(), schema_version: "cap_v1" })).toBe(
      true
    );
  });

  it("quarantines a digest without trusted publisher provenance", () => {
    expect(
      evaluateModelAdmission(request({ publisher_verified: false })).decision
    ).toBe("QUARANTINE");
    expect(
      evaluateModelAdmission(request({ publisher: "unknown-hub", trusted_publishers: ["aistroyka-internal"] }))
        .reasons.join(" ")
    ).toMatch(/trusted publisher/);
  });

  it("quarantines checksum mismatch, unknown license, and unreviewed loader or quantization", () => {
    expect(
      evaluateModelAdmission(
        request({
          actual_artifact_sha256:
            "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        })
      ).reasons.join(" ")
    ).toMatch(/checksum mismatch/);
    expect(evaluateModelAdmission(request({ license: "unknown" })).decision).toBe("QUARANTINE");
    expect(evaluateModelAdmission(request({ loader_reviewed: false })).decision).toBe("QUARANTINE");
    expect(evaluateModelAdmission(request({ quantization_reviewed: false })).decision).toBe(
      "QUARANTINE"
    );
  });

  it("requires scoped re-admission after an artifact or loader update", () => {
    expect(
      evaluateModelAdmission(
        request({
          previous_artifact_sha256:
            "sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
          revalidated: false,
        })
      ).reasons.join(" ")
    ).toMatch(/re-admission/);
    expect(
      evaluateModelAdmission(
        request({
          previous_loader_digest:
            "sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
          revalidated: false,
        })
      ).decision
    ).toBe("QUARANTINE");
  });

  it("does not transfer a model-card evaluation onto a GGUF conversion", () => {
    const verdict = evaluateModelAdmission(
      request({
        gguf_conversion: true,
        model_card_eval_claimed: true,
        conversion_eval_present: false,
      })
    );
    expect(verdict.decision).toBe("QUARANTINE");
    expect(verdict.reasons.join(" ")).toMatch(/model-card/);
    expect(verdict.download).toBe(false);
  });

  it("denies auto-download, install, execute, fallback, and routing-policy changes", () => {
    expect(evaluateModelAdmission(request({ auto_download_requested: true })).decision).toBe("DENY");
    expect(evaluateModelAdmission(request({ auto_install_requested: true })).decision).toBe("DENY");
    expect(evaluateModelAdmission(request({ execute_requested: true })).decision).toBe("DENY");
    expect(evaluateModelAdmission(request({ fallback_requested: true })).decision).toBe("DENY");
    expect(evaluateModelAdmission(request({ local_primary_preserved: false })).decision).toBe("DENY");
    expect(evaluateModelAdmission(request({ paid_review_only_preserved: false })).decision).toBe(
      "DENY"
    );
    expect(evaluateModelAdmission(request({ auto_download_requested: true })).enabled).toBe(false);
  });
});
