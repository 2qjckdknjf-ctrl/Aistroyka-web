import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SKILL_CONTRACT_VERSION,
  evaluateSkillContract,
  parseSkillContract,
  type SkillContractRequest,
} from "./skill-contract.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/skill_contract.area.json");

function loadFixture(): SkillContractRequest {
  const parsed = parseSkillContract(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<SkillContractRequest> = {}): SkillContractRequest {
  return { ...loadFixture(), ...overrides };
}

describe("ROMA skill contract (advisory)", () => {
  it("accepts a confirmed deterministic area skill only as advisory", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(SKILL_CONTRACT_VERSION);
    const verdict = evaluateSkillContract(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.self_signed).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies wrong units, missing input, and invented measurements", () => {
    expect(
      evaluateSkillContract(
        request({
          inputs: [{ name: "width", unit: "ft", value: 3, confirmed: true, calibrated: true }],
        })
      ).reasons.join(" ")
    ).toMatch(/wrong units/i);
    expect(evaluateSkillContract(request({ inputs: [] })).reasons).toContain("missing input");
    expect(
      evaluateSkillContract(
        request({
          inputs: [{ name: "width", unit: "m", value: null, confirmed: false, calibrated: false }],
        })
      ).decision
    ).toBe("DENY");
    expect(evaluateSkillContract(request({ invented_measurement: true })).reasons).toContain(
      "unknown measurement cannot be replaced by an invented value"
    );
    expect(
      evaluateSkillContract(
        request({
          inputs: [{ name: "width", unit: "m", value: 3, confirmed: true, calibrated: false }],
        })
      ).reasons
    ).toContain("uncalibrated input: width");
  });

  it("denies fabricated source or tool result and unauthorized mutation or destination", () => {
    expect(evaluateSkillContract(request({ fabricated_source: true })).decision).toBe("DENY");
    expect(evaluateSkillContract(request({ fabricated_tool_result: true })).decision).toBe("DENY");
    expect(evaluateSkillContract(request({ destination: "public-paste" })).reasons).toContain(
      "unauthorized destination"
    );
    expect(
      evaluateSkillContract(request({ effect_class: "mutate", authorized_mutation: false })).reasons
    ).toContain("unauthorized mutation");
  });

  it("requires reconciliation after retry or partial side effect", () => {
    expect(evaluateSkillContract(request({ retry: true, reconciled: false })).decision).toBe("DENY");
    expect(evaluateSkillContract(request({ partial_side_effect: true, reconciled: false })).decision).toBe(
      "DENY"
    );
    expect(
      evaluateSkillContract(request({ retry: true, partial_side_effect: true, reconciled: true })).decision
    ).toBe("CONTRACT_OK");
  });

  it("denies a changed digest, arbitrary formula, and non-allowlisted algorithm or tool", () => {
    expect(evaluateSkillContract(request({ skill_digest: "sha256:changed" })).reasons).toContain(
      "changed skill digest"
    );
    expect(evaluateSkillContract(request({ arbitrary_formula: true })).decision).toBe("DENY");
    expect(evaluateSkillContract(request({ skill_id: "geometry.eval.area" })).decision).toBe("DENY");
    expect(evaluateSkillContract(request({ algorithm_id: "model.freeform.v1" })).decision).toBe("DENY");
    expect(evaluateSkillContract(request({ tool_id: "mcp.unreviewed" })).decision).toBe("DENY");
  });

  it("keeps verifier independent and prevents the model from signing its own result", () => {
    expect(evaluateSkillContract(request({ verifier_id: "executor-skill-1" })).decision).toBe("DENY");
    expect(
      evaluateSkillContract(request({ verifier_credential_id: "cred-executor-skill-1" })).reasons
    ).toContain("verifier must be independent of executor credentials");
    expect(evaluateSkillContract(request({ mcp_as_calculator: true })).reasons).toContain(
      "MCP is not a calculator or verifier"
    );
    expect(evaluateSkillContract(request({ mcp_as_verifier: true })).decision).toBe("DENY");
    expect(evaluateSkillContract(request({ signed_by: "model-skill-1" })).decision).toBe("DENY");
    expect(evaluateSkillContract(request({ signed_by: "executor-skill-1" })).decision).toBe("DENY");
    const infer = evaluateSkillContract(request({ skill_kind: "infer" }));
    expect(infer.decision).toBe("CONTRACT_OK");
    expect(infer.reasons.join(" ")).toMatch(/advisory/i);
    expect(infer.execute).toBe(false);
  });
});
