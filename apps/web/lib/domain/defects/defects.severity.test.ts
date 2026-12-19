import { describe, expect, it } from "vitest";
import { parseDefectSeverity } from "./defects.severity";

describe("parseDefectSeverity", () => {
  it("treats empty values as unset", () => {
    expect(parseDefectSeverity(undefined)).toEqual({ ok: true, severity: null });
    expect(parseDefectSeverity(null)).toEqual({ ok: true, severity: null });
    expect(parseDefectSeverity("")).toEqual({ ok: true, severity: null });
  });

  it("accepts the four operational tiers", () => {
    expect(parseDefectSeverity("critical")).toEqual({ ok: true, severity: "critical" });
    expect(parseDefectSeverity("low")).toEqual({ ok: true, severity: "low" });
  });

  it("rejects unknown labels so T02 cannot be bypassed with a free-text value", () => {
    expect(parseDefectSeverity("major")).toEqual({ ok: false });
    expect(parseDefectSeverity(1)).toEqual({ ok: false });
  });
});
