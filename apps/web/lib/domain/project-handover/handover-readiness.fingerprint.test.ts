import { describe, expect, it } from "vitest";
import { handoverReadinessFingerprint } from "./handover-readiness.fingerprint";

describe("handoverReadinessFingerprint", () => {
  it("is stable across blocker order and ignores titles", () => {
    const a = handoverReadinessFingerprint({
      outcome: "BLOCKED",
      physicalReady: false,
      blockers: [
        { code: "open_defects", severity: "blocking", count: 2 },
        { code: "pending_reports", severity: "blocking", count: 1 },
      ],
    });
    const b = handoverReadinessFingerprint({
      outcome: "BLOCKED",
      physicalReady: false,
      blockers: [
        { code: "pending_reports", severity: "blocking", count: 1 },
        { code: "open_defects", severity: "blocking", count: 2 },
      ],
    });
    expect(a).toBe(b);
  });

  it("changes when the same BLOCKED outcome hides a different blocker set", () => {
    const before = handoverReadinessFingerprint({
      outcome: "BLOCKED",
      physicalReady: true,
      blockers: [{ code: "open_defects", severity: "blocking", count: 1 }],
    });
    const after = handoverReadinessFingerprint({
      outcome: "BLOCKED",
      physicalReady: true,
      blockers: [{ code: "required_protocol_never_created", severity: "blocking", count: 0 }],
    });
    expect(before).not.toBe(after);
  });
});
