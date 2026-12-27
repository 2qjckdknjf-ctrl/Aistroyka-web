import { describe, expect, it } from "vitest";
import { translateContactError } from "./contact-api-errors";

const t = (key: string) => `t:${key}`;

describe("translateContactError", () => {
  it("maps known contact API errors", () => {
    expect(translateContactError("Name is required", t)).toBe("t:errorNameRequired");
    expect(translateContactError("Invalid email", t)).toBe("t:errorInvalidEmail");
    expect(translateContactError("Message is required", t)).toBe("t:errorMessageRequired");
    expect(translateContactError("Something went wrong", t)).toBe("t:error");
  });

  it("maps combined validation messages", () => {
    expect(translateContactError("Name is required Invalid email Message is required", t)).toBe(
      "t:errorNameRequired t:errorInvalidEmail t:errorMessageRequired"
    );
  });

  it("falls back to the generic contact error", () => {
    expect(translateContactError(undefined, t)).toBe("t:error");
    expect(translateContactError("unexpected backend text", t)).toBe("t:error");
  });
});
