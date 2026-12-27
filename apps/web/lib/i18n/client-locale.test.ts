import { describe, expect, it } from "vitest";
import { isUiLocale, resolveClientLocale } from "./client-locale";

describe("resolveClientLocale", () => {
  it("prefers an explicit supported locale", () => {
    expect(resolveClientLocale("es")).toBe("es");
    expect(resolveClientLocale("it")).toBe("it");
  });

  it("falls back to the product default for unknown values", () => {
    expect(isUiLocale("de")).toBe(false);
    expect(resolveClientLocale("de")).toBe("ru");
  });
});
