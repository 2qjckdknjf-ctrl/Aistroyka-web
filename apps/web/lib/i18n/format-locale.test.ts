import { describe, expect, it } from "vitest";
import {
  formatLocaleDate,
  formatLocaleDateTime,
  formatLocaleNumber,
  normalizeUiLocale,
} from "./format-locale";

describe("format-locale", () => {
  it("normalizes unknown locales to English", () => {
    expect(normalizeUiLocale("de")).toBe("en");
    expect(normalizeUiLocale("ru")).toBe("ru");
  });

  it("formats weekday labels with the requested locale", () => {
    const en = formatLocaleDate("2026-12-19", "en", { weekday: "short" });
    const ru = formatLocaleDate("2026-12-19", "ru", { weekday: "short" });
    expect(en).not.toBe(ru);
    expect(en.toLowerCase()).toContain("sat");
  });

  it("formats month headers with the requested locale", () => {
    const en = formatLocaleDate("2026-10-01", "en", { month: "short", year: "numeric" });
    const ru = formatLocaleDate("2026-10-01", "ru", { month: "short", year: "numeric" });
    expect(en).not.toBe(ru);
  });

  it("returns an em dash for invalid dates", () => {
    expect(formatLocaleDate("not-a-date", "en")).toBe("—");
    expect(formatLocaleDateTime("", "ru")).toBe("—");
  });

  it("formats numbers with the requested locale", () => {
    expect(formatLocaleNumber(1200.5, "en", { maximumFractionDigits: 2 })).toContain("1");
    expect(formatLocaleNumber(1200.5, "ru", { maximumFractionDigits: 2 })).not.toBe(
      formatLocaleNumber(1200.5, "en", { maximumFractionDigits: 2 }),
    );
  });
});
