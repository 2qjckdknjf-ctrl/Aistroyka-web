import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  HARNESS_LEDGER_VERSION,
  evaluateHarnessLedger,
  parseHarnessLedgerRequest,
  type HarnessLedgerRequest,
} from "./harness-ledger.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/harness_ledger.healthy.json");
const SHA = "fbd6f5a2c7b3db6fc365c453291b23b1bd5f80a7";

function loadFixture(): HarnessLedgerRequest {
  const parsed = parseHarnessLedgerRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<HarnessLedgerRequest> = {}): HarnessLedgerRequest {
  return { ...loadFixture(), ...overrides };
}

describe("ROMA-TRACE-002 / ROMA-OBS-001 Harness Ledger (advisory)", () => {
  it("closes verified remediation only at a healthy deployed fix", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(HARNESS_LEDGER_VERSION);
    expect(parsed.head_sha).toBe(SHA);
    const verdict = evaluateHarnessLedger(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.remediation_complete).toBe(true);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.deploy_authorized).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("does not treat PR creation as verified remediation", () => {
    const verdict = evaluateHarnessLedger(
      request({
        pr_created: true,
        merged: false,
        deployed: false,
        healthy: false,
        healthy_evidence: false,
      })
    );
    expect(verdict.remediation_complete).toBe(false);
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.reasons.join(" ")).toMatch(/PR creation/);
  });

  it("keeps an unknown denominator or unknown state from completing the ledger", () => {
    expect(evaluateHarnessLedger(request({ denominator_known: false })).decision).toBe("UNKNOWN");
    expect(evaluateHarnessLedger(request({ unknown_state: true })).remediation_complete).toBe(false);
  });

  it("requires deploy and healthy evidence after merge", () => {
    const verdict = evaluateHarnessLedger(
      request({
        merged: true,
        deployed: false,
        healthy: false,
        healthy_evidence: false,
      })
    );
    expect(verdict.decision).toBe("INCOMPLETE");
    expect(verdict.remediation_complete).toBe(false);
    expect(verdict.reasons.join(" ")).toMatch(/healthy deployed fix/);
  });

  it("denies a HEAD SHA mismatch and never authorizes merge or deploy", () => {
    const verdict = evaluateHarnessLedger(
      request({ head_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" })
    );
    expect(verdict.decision).toBe("DENY");
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.deploy_authorized).toBe(false);
  });
});
