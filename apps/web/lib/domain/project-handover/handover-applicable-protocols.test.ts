import { describe, expect, it } from "vitest";
import {
  PROJECT_HANDOVER_APPLICABLE_PROTOCOLS,
  blockersForApplicableProtocol,
} from "./handover-applicable-protocols";

describe("blockersForApplicableProtocol (T17/T15)", () => {
  const protocol = PROJECT_HANDOVER_APPLICABLE_PROTOCOLS[0]!;
  const href = "/dashboard/projects/p1?tab=documents";

  it("blocks when required protocol was never created", () => {
    const b = blockersForApplicableProtocol(
      protocol,
      { total: 0, accepted: 0, priorAcceptanceEvents: 0 },
      href
    );
    expect(b).toHaveLength(1);
    expect(b[0]?.code).toBe("required_protocol_never_created");
    expect(b[0]?.count).toBe(0);
  });

  it("blocks when protocol rows exist but none accepted", () => {
    const b = blockersForApplicableProtocol(
      protocol,
      { total: 2, accepted: 0, priorAcceptanceEvents: 0 },
      href
    );
    expect(b[0]?.code).toBe("required_protocol_not_accepted");
    expect(b[0]?.count).toBe(2);
  });

  it("T15: uses revoked code when prior acceptance exists but none remain accepted", () => {
    const b = blockersForApplicableProtocol(
      protocol,
      { total: 1, accepted: 0, priorAcceptanceEvents: 1 },
      href
    );
    expect(b[0]?.code).toBe("required_protocol_revoked");
    expect(b[0]?.detail).toMatch(/revoked/i);
  });

  it("emits no blocker when an accepted protocol exists", () => {
    expect(
      blockersForApplicableProtocol(
        protocol,
        { total: 1, accepted: 1, priorAcceptanceEvents: 1 },
        href
      )
    ).toEqual([]);
  });

  it("emits unavailable when counts cannot be read", () => {
    const b = blockersForApplicableProtocol(
      protocol,
      { total: null, accepted: null, priorAcceptanceEvents: null },
      href
    );
    expect(b[0]?.code).toContain("unavailable");
  });
});
