import { describe, expect, it } from "vitest";
import {
  composeFallbackProjectName,
  hasProjectSetupFields,
  isMissingProjectSetupColumns,
  normalizeOptionalText,
} from "./project-setup";

describe("project setup helpers", () => {
  it("normalizes blank optional text to null", () => {
    expect(normalizeOptionalText("  ", 20)).toBeNull();
    expect(normalizeOptionalText("  Dubai  ", 20)).toBe("Dubai");
  });

  it("detects missing setup columns from PostgREST and Postgres errors", () => {
    expect(isMissingProjectSetupColumns({ code: "PGRST204", message: "Could not find the 'address' column" })).toBe(true);
    expect(isMissingProjectSetupColumns({ code: "42703", message: "column projects.address does not exist" })).toBe(true);
    expect(isMissingProjectSetupColumns({ code: "23505", message: "duplicate" })).toBe(false);
  });

  it("composes fallback title only from present setup fields", () => {
    expect(composeFallbackProjectName("Villa", "Marina", "Owner")).toBe("Villa · Marina · Owner");
    expect(composeFallbackProjectName("Villa", null, null)).toBe("Villa");
    expect(hasProjectSetupFields({ address: "Marina" })).toBe(true);
    expect(hasProjectSetupFields({ address: null, client_label: null, setup_notes: null })).toBe(false);
  });
});
