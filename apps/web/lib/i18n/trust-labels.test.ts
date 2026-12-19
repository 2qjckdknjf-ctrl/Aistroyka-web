import { describe, expect, it } from "vitest";
import {
  localizeTrustHintType,
  localizeTrustIndexLevel,
  localizeTrustSeverity,
} from "./trust-labels";

const messages: Record<string, string> = {
  trustLevelLow: "Low",
  trustLevelMedium: "Medium",
  trustLevelHigh: "High",
  trustSeverityInfo: "Info",
  trustSeverityWarning: "Warning",
  trustSeverityCritical: "Critical",
  hint: "Hint",
  trustHintType_governance_drift: "Governance drift",
};

const t = (key: string) => messages[key] ?? key;

describe("trust label localization", () => {
  it("maps known trust index levels", () => {
    expect(localizeTrustIndexLevel("high", t)).toBe("High");
    expect(localizeTrustIndexLevel("MEDIUM", t)).toBe("Medium");
    expect(localizeTrustIndexLevel(undefined, t)).toBe("Medium");
  });

  it("passes unknown trust index labels through", () => {
    expect(localizeTrustIndexLevel("custom_band", t)).toBe("custom band");
  });

  it("maps known severities and passes unknown values through", () => {
    expect(localizeTrustSeverity("critical", t)).toBe("Critical");
    expect(localizeTrustSeverity("notice", t)).toBe("notice");
  });

  it("maps known hint types and falls back to underscore-replaced tokens", () => {
    expect(localizeTrustHintType("governance_drift", t)).toBe("Governance drift");
    expect(localizeTrustHintType("unknown_signal", t)).toBe("unknown signal");
    expect(localizeTrustHintType(undefined, t)).toBe("Hint");
  });

  it("falls back when translation lookup throws for missing hint types", () => {
    const throwing = (key: string) => {
      if (key.startsWith("trustHintType_")) throw new Error("MISSING_MESSAGE");
      return messages[key] ?? key;
    };
    expect(localizeTrustHintType("unknown_signal", throwing)).toBe("unknown signal");
  });
});
