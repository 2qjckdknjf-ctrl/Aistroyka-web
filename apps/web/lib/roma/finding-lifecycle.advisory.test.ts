import { describe, expect, it } from "vitest";
import {
  applyFindingTransition,
  applyScanSilence,
  evaluateFindingClosure,
  findingFingerprint,
  ingestFinding,
  type FindingRecord,
} from "./finding-lifecycle.advisory";

const NOW = "2026-12-28T13:00:00Z";

function baseFinding(overrides: Partial<FindingRecord> = {}): FindingRecord {
  const identity = {
    asset: "aistroyka-web",
    repo: "2qjckdknjf-ctrl/Aistroyka-web",
    path: "apps/web/middleware.ts",
    rule: "authz-bypass",
    cwe: "CWE-285",
    source_revision: "fbd6f5a2c7b3db6fc365c453291b23b1bd5f80a7",
  };
  return {
    ...identity,
    finding_id: "FIND-INC-001",
    fingerprint: findingFingerprint(identity),
    aliases: ["scanner:authz-bypass"],
    discovered_at: NOW,
    last_seen_at: NOW,
    severity: "critical",
    rationale: "Tenant boundary can be skipped",
    exploitability: "authenticated member",
    affected_versions: ["main"],
    owner: "security-owner",
    due_milestone: "R1",
    containment: "deny privileged route",
    evidence_refs: ["EV-1"],
    state: "discovered",
    scan_present: true,
    ...overrides,
  };
}

describe("ROMA-INC-001 finding lifecycle (advisory)", () => {
  it("records a stable fingerprint and starts at discovered", () => {
    const finding = baseFinding();
    const ingested = ingestFinding([], finding);
    expect(ingested.findings).toHaveLength(1);
    expect(ingested.decision.state).toBe("discovered");
    expect(ingested.findings[0]?.fingerprint).toBe(findingFingerprint(finding));
  });

  it("allows the required forward path and rejects a skip to resolved", () => {
    const finding = baseFinding({ state: "discovered" });
    expect(applyFindingTransition(finding, "triaged", NOW).allowed).toBe(true);
    expect(applyFindingTransition(finding, "resolved", NOW).allowed).toBe(false);
  });

  it("reopens the same finding on recurrence without creating a duplicate", () => {
    const resolved = baseFinding({ state: "resolved", scan_present: true });
    const again = ingestFinding([resolved], baseFinding({ last_seen_at: "2026-12-28T14:00:00Z" }));
    expect(again.findings).toHaveLength(1);
    expect(again.decision.state).toBe("reopened");
    expect(again.findings[0]?.finding_id).toBe("FIND-INC-001");
    expect(again.decision.release_blocked).toBe(true);

    const lowReopen = ingestFinding(
      [baseFinding({ severity: "low", state: "resolved", scan_present: true })],
      baseFinding({ severity: "low", last_seen_at: "2026-12-28T14:00:00Z" })
    );
    expect(lowReopen.decision.state).toBe("reopened");
    expect(lowReopen.decision.release_blocked).toBe(false);
  });

  it("does not treat scan silence as resolution", () => {
    const finding = baseFinding({ state: "verification_pending", scan_present: false });
    const silence = applyScanSilence(finding, NOW);
    expect(silence.allowed).toBe(false);
    expect(silence.state).toBe("verification_pending");
    expect(evaluateFindingClosure(finding, NOW).allowed).toBe(false);
  });

  it("requires reason, independent approver and expiry for accepted_risk", () => {
    const finding = baseFinding({ state: "confirmed" });
    expect(applyFindingTransition(finding, "accepted_risk", NOW).allowed).toBe(false);
    expect(
      applyFindingTransition(
        baseFinding({
          state: "confirmed",
          disposition_reason: "compensating control",
          independent_approver: "security-owner",
          expiry: "2027-01-28T00:00:00Z",
        }),
        "accepted_risk",
        NOW
      ).allowed
    ).toBe(false);
    expect(
      applyFindingTransition(
        baseFinding({
          state: "confirmed",
          disposition_reason: "compensating control",
          independent_approver: "independent-reviewer",
          expiry: "2027-01-28T00:00:00Z",
        }),
        "accepted_risk",
        NOW
      ).allowed
    ).toBe(true);
  });

  it("blocks release for a confirmed critical finding", () => {
    const decision = applyFindingTransition(baseFinding({ state: "triaged" }), "confirmed", NOW);
    expect(decision.allowed).toBe(true);
    expect(decision.release_blocked).toBe(true);
    const reopened = applyFindingTransition(
      baseFinding({
        state: "accepted_risk",
        expiry: "2026-01-01T00:00:00Z",
      }),
      "reopened",
      NOW
    );
    expect(reopened.allowed).toBe(true);
    expect(reopened.release_blocked).toBe(true);
  });

  it("closes only with fix PR, exact commit, tests, independent verdict and runtime evidence", () => {
    const incomplete = evaluateFindingClosure(
      baseFinding({ state: "verification_pending", runtime_matters: true }),
      NOW
    );
    expect(incomplete.allowed).toBe(false);

    const closed = evaluateFindingClosure(
      baseFinding({
        state: "verification_pending",
        runtime_matters: true,
        fix_pr: "https://github.com/2qjckdknjf-ctrl/Aistroyka-web/pull/1",
        fix_commit: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        regression_tests: ["finding.regression.test.ts"],
        negative_tests: ["finding.negative.test.ts"],
        independent_verdict: "PASS",
        independent_verifier: "independent-reviewer",
        deployment_evidence: "staging health sha7",
      }),
      NOW
    );
    expect(closed.allowed).toBe(true);
    expect(closed.state).toBe("resolved");
    expect(closed.release_blocked).toBe(false);
  });

  it("rejects a self-approved production fix", () => {
    const decision = evaluateFindingClosure(
      baseFinding({
        state: "verification_pending",
        production_fix: true,
        production_fix_approver: "security-owner",
        fix_pr: "pr-1",
        fix_commit: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        regression_tests: ["finding.regression.test.ts"],
        negative_tests: ["finding.negative.test.ts"],
        independent_verdict: "PASS",
        independent_verifier: "independent-reviewer",
      }),
      NOW
    );
    expect(decision.allowed).toBe(false);
    expect(decision.reasons).toContain("production fix cannot be self-approved");
  });
});
