import { describe, expect, it } from "vitest";
import {
  defectTransitionAllowed,
  formatDuplicateClosureNote,
  formatRecurrenceOpenNote,
  isDefectId,
} from "./defects.transitions";

describe("defectTransitionAllowed", () => {
  it("blocks bare open→closed without early-close basis", () => {
    const r = defectTransitionAllowed("open", "closed", null);
    expect(r.ok).toBe(false);
  });

  it("allows open→closed with cancelled", () => {
    expect(defectTransitionAllowed("open", "closed", "cancelled").ok).toBe(true);
  });

  it("rejects verified_fix for early close", () => {
    const r = defectTransitionAllowed("open", "closed", "verified_fix");
    expect(r.ok).toBe(false);
  });

  it("allows resolved→closed without basis or with verified_fix", () => {
    expect(defectTransitionAllowed("resolved", "closed", null).ok).toBe(true);
    expect(defectTransitionAllowed("resolved", "closed", "verified_fix").ok).toBe(true);
    expect(defectTransitionAllowed("resolved", "closed", "cancelled").ok).toBe(false);
  });

  it("allows closed→open reopen edge", () => {
    expect(defectTransitionAllowed("closed", "open", null).ok).toBe(true);
  });
});

describe("duplicate / recurrence helpers", () => {
  it("validates defect ids and formats primary / recurrence links", () => {
    const id = "33333333-3333-4333-8333-333333333333";
    expect(isDefectId(id)).toBe(true);
    expect(isDefectId("not-a-uuid")).toBe(false);
    expect(formatDuplicateClosureNote(id, "same crack")).toBe(`[duplicate:${id}] same crack`);
    expect(formatRecurrenceOpenNote(id, "post-handover recurrence")).toBe(
      `[recurrence:${id}] post-handover recurrence`
    );
  });
});
