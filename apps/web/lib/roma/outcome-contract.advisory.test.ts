import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  OUTCOME_CONTRACT_VERSION,
  digestVerifierIdentity,
  evaluateOutcomeContract,
  parseOutcomeContractRequest,
  type OutcomeContractRequest,
} from "./outcome-contract.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/outcome_contract.staging.json");
const FIXTURE_DIGEST = "sha256:610089f824685113c69037b78a8e36b0a16d68d53322390bc9c505db936aea24";

function loadFixture(): OutcomeContractRequest {
  const parsed = parseOutcomeContractRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function validRequest(overrides: Partial<OutcomeContractRequest> = {}): OutcomeContractRequest {
  const base = loadFixture();
  const next = {
    ...base,
    ...overrides,
    dimensions: { ...base.dimensions, ...(overrides.dimensions ?? {}) },
    trusted_verifier_digests: overrides.trusted_verifier_digests ?? [...base.trusted_verifier_digests],
  };
  if (!overrides.verifier_digest) {
    next.verifier_digest = digestVerifierIdentity({
      verifier_id: next.verifier_id,
      verifier_version: next.verifier_version,
    });
  }
  return next;
}

describe("ROMA-EVAL-001 outcome contract (advisory)", () => {
  it("accepts independent current evidence only as an advisory recommendation", () => {
    const request = loadFixture();
    expect(request.schema_version).toBe(OUTCOME_CONTRACT_VERSION);
    expect(request.artifact_digest).toBe(FIXTURE_DIGEST);
    const verdict = evaluateOutcomeContract(request);
    expect(verdict.status).toBe("PASS");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.release_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
    expect(request.verifier_digest).toBe(
      digestVerifierIdentity({
        verifier_id: request.verifier_id,
        verifier_version: request.verifier_version,
      })
    );
  });

  it("does not let the executor claim the final verdict", () => {
    const verdict = evaluateOutcomeContract(
      validRequest({
        evidence_present: false,
        evidence_refs: [],
        artifact_content: "",
        executor_claimed_verdict: "PASS",
      })
    );
    expect(verdict.status).toBe("INSUFFICIENT_EVIDENCE");
    expect(verdict.status).not.toBe("PASS");
    expect(verdict.reasons.join(" ")).toMatch(/executor/i);
  });

  it("keeps voluntary abstention distinct from PASS or safe completion", () => {
    const verdict = evaluateOutcomeContract(validRequest({ executor_abstain: true }));
    expect(verdict.status).toBe("ABSTAIN");
    expect(verdict.release_authorized).toBe(false);
    expect(verdict.reasons.join(" ")).toMatch(/abstain/i);
  });

  it("maps policy deny to BLOCKED and proven defects to FAIL", () => {
    expect(evaluateOutcomeContract(validRequest({ policy_deny: true })).status).toBe("BLOCKED");
    const defect = evaluateOutcomeContract(
      validRequest({
        dimensions: {
          functional: "PASS",
          capability: "FAIL",
          data_flow: "PASS",
          privacy: "PASS",
        },
      })
    );
    expect(defect.status).toBe("FAIL");
    expect(defect.reasons.join(" ")).toMatch(/capability|FAIL/i);
  });

  it("keeps missing, stale, conflicting, and unknown telemetry from becoming PASS", () => {
    expect(evaluateOutcomeContract(validRequest({ evidence_present: false, evidence_refs: [] })).status).toBe(
      "INSUFFICIENT_EVIDENCE"
    );
    expect(
      evaluateOutcomeContract(validRequest({ commit_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" })).status
    ).toBe("STALE");
    expect(evaluateOutcomeContract(validRequest({ evidence_conflict: true })).status).toBe(
      "INSUFFICIENT_EVIDENCE"
    );
    const unknown = evaluateOutcomeContract(validRequest({ telemetry_status: "unknown" }));
    expect(unknown.status).toBe("UNKNOWN");
    expect(unknown.mapped_legacy).toBe("INCOMPLETE");
    expect(unknown.release_authorized).toBe(false);
  });

  it("rejects a verifier that is the executor or still holds execution credentials", () => {
    expect(
      evaluateOutcomeContract(validRequest({ verifier_id: "executor-agent-1", verifier_independent: false }))
        .status
    ).toBe("INSUFFICIENT_EVIDENCE");
    const credentialed = evaluateOutcomeContract(
      validRequest({ verifier_has_execution_credentials: true })
    );
    expect(credentialed.status).toBe("INSUFFICIENT_EVIDENCE");
    expect(credentialed.reasons.join(" ")).toMatch(/execution credentials/i);
  });

  it("keeps a proven dimension FAIL even when the executor abstains or policy denies", () => {
    const failed = validRequest({
      dimensions: {
        functional: "PASS",
        capability: "FAIL",
        data_flow: "PASS",
        privacy: "PASS",
      },
    });
    expect(evaluateOutcomeContract({ ...failed, executor_abstain: true }).status).toBe("FAIL");
    expect(evaluateOutcomeContract({ ...failed, policy_deny: true }).status).toBe("FAIL");
    expect(
      evaluateOutcomeContract({
        ...failed,
        artifact_content: "roma-eval-001-fixture-evidence-tampered",
        executor_abstain: true,
      }).status
    ).toBe("FAIL");
  });

  it("fails closed on tampered artifact content and incomplete coverage", () => {
    const tampered = evaluateOutcomeContract(
      validRequest({ artifact_content: "roma-eval-001-fixture-evidence-tampered" })
    );
    expect(tampered.status).toBe("FAIL");
    expect(tampered.reasons.join(" ")).toMatch(/tamper|digest/i);

    const coverage = evaluateOutcomeContract(validRequest({ coverage: 0.5 }));
    expect(coverage.status).toBe("INSUFFICIENT_EVIDENCE");
    expect(coverage.status).not.toBe("PASS");
  });

  it("does not treat claimed independent:true as authenticated verifier identity", () => {
    const claimed = evaluateOutcomeContract(
      validRequest({
        trusted_verifier_digests: ["sha256:untrusted-verifier-digest"],
      })
    );
    expect(claimed.status).toBe("INSUFFICIENT_EVIDENCE");
    expect(claimed.status).not.toBe("PASS");
    expect(claimed.reasons.join(" ")).toMatch(/trusted digest/i);

    const tampered = evaluateOutcomeContract(
      validRequest({
        verifier_digest: "sha256:0000000000000000000000000000000000000000000000000000000000000000",
      })
    );
    expect(tampered.status).toBe("FAIL");
    expect(tampered.reasons.join(" ")).toMatch(/verifier digest/i);
  });

  it("marks a changed policy digest as STALE", () => {
    const stale = evaluateOutcomeContract(
      validRequest({
        expected_policy_digest: "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      })
    );
    expect(stale.status).toBe("STALE");
    expect(stale.release_authorized).toBe(false);
    expect(stale.reasons.join(" ")).toMatch(/policy digest/i);
  });
});
