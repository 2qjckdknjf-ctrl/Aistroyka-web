import { describe, expect, it } from "vitest";
import { workerOptionLabel } from "./worker-option-label";

describe("workerOptionLabel", () => {
  it("prefers a resolved label", () => {
    expect(workerOptionLabel({ user_id: "abcdefgh-1111", label: "Sam" })).toBe("Sam");
  });

  it("falls back to a truncated id", () => {
    expect(workerOptionLabel({ user_id: "abcdefgh-1111", label: null })).toBe("abcdefgh…");
  });
});
