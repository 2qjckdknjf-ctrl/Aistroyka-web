import { createHash } from "node:crypto";

export const FINDING_LIFECYCLE_VERSION = "fl_v1";

export type FindingState =
  | "discovered"
  | "triaged"
  | "confirmed"
  | "fix_in_progress"
  | "fix_proposed"
  | "verification_pending"
  | "resolved"
  | "accepted_risk"
  | "false_positive"
  | "reopened";

export type FindingSeverity = "critical" | "high" | "medium" | "low";

export type FindingFingerprintInput = {
  asset: string;
  repo: string;
  path: string;
  rule: string;
  cwe: string;
  source_revision: string;
};

export type FindingRecord = FindingFingerprintInput & {
  finding_id: string;
  fingerprint: string;
  aliases: string[];
  discovered_at: string;
  last_seen_at: string;
  severity: FindingSeverity;
  rationale: string;
  exploitability: string;
  affected_versions: string[];
  owner: string;
  due_milestone: string;
  containment: string;
  evidence_refs: string[];
  state: FindingState;
  scan_present: boolean;
  fix_pr?: string;
  fix_commit?: string;
  regression_tests?: string[];
  negative_tests?: string[];
  independent_verdict?: "PASS" | "FAIL";
  independent_verifier?: string;
  deployment_evidence?: string;
  runtime_matters?: boolean;
  disposition_reason?: string;
  independent_approver?: string;
  expiry?: string;
  production_fix?: boolean;
  production_fix_approver?: string;
};

export type FindingDecision = {
  allowed: boolean;
  state: FindingState;
  release_blocked: boolean;
  reasons: string[];
  advisory: true;
};

const FORWARD: Record<FindingState, FindingState[]> = {
  discovered: ["triaged"],
  triaged: ["confirmed", "false_positive"],
  confirmed: ["fix_in_progress", "accepted_risk"],
  fix_in_progress: ["fix_proposed"],
  fix_proposed: ["verification_pending"],
  verification_pending: ["resolved", "fix_in_progress"],
  resolved: ["reopened"],
  accepted_risk: ["reopened"],
  false_positive: ["reopened"],
  reopened: ["triaged"],
};

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function findingFingerprint(input: FindingFingerprintInput): string {
  const material = [
    normalize(input.asset),
    normalize(input.repo),
    normalize(input.path),
    normalize(input.rule),
    normalize(input.cwe),
    normalize(input.source_revision),
  ].join("|");
  return `sha256:${createHash("sha256").update(material, "utf8").digest("hex")}`;
}

function deny(state: FindingState, reasons: string[], releaseBlocked: boolean): FindingDecision {
  return { allowed: false, state, release_blocked: releaseBlocked, reasons, advisory: true };
}

function allow(state: FindingState, reasons: string[], releaseBlocked: boolean): FindingDecision {
  return { allowed: true, state, release_blocked: releaseBlocked, reasons, advisory: true };
}

export function releaseBlockedByFinding(finding: FindingRecord, nowIso: string): boolean {
  if (finding.severity !== "critical") return false;
  if (finding.state === "resolved") return false;
  if (finding.state === "false_positive") return false;
  if (finding.state === "accepted_risk") {
    return !finding.expiry || finding.expiry <= nowIso;
  }
  return finding.state === "confirmed" || finding.state === "reopened" || finding.state === "fix_in_progress" || finding.state === "fix_proposed" || finding.state === "verification_pending";
}

function independentActor(finding: FindingRecord, actor: string | undefined): boolean {
  const value = normalize(actor ?? "");
  return value.length > 0 && value !== normalize(finding.owner);
}

function hasFutureExpiry(expiry: string | undefined, nowIso: string): boolean {
  const value = (expiry ?? "").trim();
  const expiryMs = Date.parse(value);
  const nowMs = Date.parse(nowIso);
  return value.length > 0 && Number.isFinite(expiryMs) && Number.isFinite(nowMs) && expiryMs > nowMs;
}

export function ingestFinding(
  existing: FindingRecord[],
  incoming: FindingRecord
): { findings: FindingRecord[]; decision: FindingDecision } {
  const fingerprint = findingFingerprint(incoming);
  const match = existing.find((item) => item.fingerprint === fingerprint);
  if (!match) {
    const created = { ...incoming, fingerprint, state: "discovered" as const };
    return {
      findings: [...existing, created],
      decision: allow("discovered", ["new finding recorded"], releaseBlockedByFinding(created, incoming.last_seen_at)),
    };
  }
  if (match.state === "resolved" || match.state === "accepted_risk" || match.state === "false_positive") {
    const reopened: FindingRecord = {
      ...match,
      aliases: [...new Set([...match.aliases, ...incoming.aliases])],
      last_seen_at: incoming.last_seen_at,
      scan_present: true,
      state: "reopened",
      fix_pr: undefined,
      fix_commit: undefined,
      regression_tests: undefined,
      negative_tests: undefined,
      independent_verdict: undefined,
      independent_verifier: undefined,
      deployment_evidence: undefined,
      production_fix_approver: undefined,
    };
    return {
      findings: existing.map((item) => (item.finding_id === match.finding_id ? reopened : item)),
      decision: allow(
        "reopened",
        ["same finding recurring reopens without creating a duplicate"],
        releaseBlockedByFinding(reopened, incoming.last_seen_at)
      ),
    };
  }
  const updated: FindingRecord = {
    ...match,
    aliases: [...new Set([...match.aliases, ...incoming.aliases])],
    last_seen_at: incoming.last_seen_at,
    scan_present: true,
  };
  return {
    findings: existing.map((item) => (item.finding_id === match.finding_id ? updated : item)),
    decision: allow(updated.state, ["existing finding updated; duplicate id not created"], releaseBlockedByFinding(updated, incoming.last_seen_at)),
  };
}

export function applyFindingTransition(
  finding: FindingRecord,
  next: FindingState,
  nowIso: string
): FindingDecision {
  const blocked = releaseBlockedByFinding(finding, nowIso);
  if (!FORWARD[finding.state].includes(next)) {
    return deny(finding.state, [`transition ${finding.state} → ${next} is not allowed`], blocked);
  }
  if ((next === "accepted_risk" || next === "false_positive") && !(finding.disposition_reason ?? "").trim()) {
    return deny(finding.state, ["accepted_risk and false_positive require a reason"], blocked);
  }
  if ((next === "accepted_risk" || next === "false_positive") && !independentActor(finding, finding.independent_approver)) {
    return deny(finding.state, ["accepted_risk and false_positive require an independent approver"], blocked);
  }
  if ((next === "accepted_risk" || next === "false_positive") && !hasFutureExpiry(finding.expiry, nowIso)) {
    return deny(finding.state, ["accepted_risk and false_positive require expiry"], blocked);
  }
  if (next === "resolved") {
    return evaluateFindingClosure({ ...finding, state: "verification_pending" }, nowIso);
  }
  return allow(next, [`transitioned to ${next}`], releaseBlockedByFinding({ ...finding, state: next }, nowIso));
}

export function evaluateFindingClosure(finding: FindingRecord, nowIso: string): FindingDecision {
  const reasons: string[] = [];
  if (!(finding.fix_pr ?? "").trim()) reasons.push("closure requires a fix PR");
  if (!(finding.fix_commit ?? "").trim() || (finding.fix_commit ?? "").trim().length < 7) {
    reasons.push("closure requires an exact commit");
  }
  if ((finding.regression_tests ?? []).length < 1) reasons.push("closure requires regression tests");
  if ((finding.negative_tests ?? []).length < 1) reasons.push("closure requires negative tests");
  if (finding.independent_verdict !== "PASS") reasons.push("closure requires an independent PASS verdict");
  if (!independentActor(finding, finding.independent_verifier)) {
    reasons.push("closure requires an independent verifier");
  }
  if (finding.runtime_matters && !(finding.deployment_evidence ?? "").trim()) {
    reasons.push("runtime findings require deployment evidence");
  }
  if (finding.production_fix && !independentActor(finding, finding.production_fix_approver)) {
    reasons.push("production fix cannot be self-approved");
  }
  if (reasons.length > 0) {
    return deny(finding.state, reasons, releaseBlockedByFinding(finding, nowIso));
  }
  return allow("resolved", ["finding closed with independent evidence"], false);
}

export function applyScanSilence(finding: FindingRecord, nowIso: string): FindingDecision {
  return deny(
    finding.state,
    ["scan silence is not resolution"],
    releaseBlockedByFinding({ ...finding, scan_present: false }, nowIso)
  );
}
