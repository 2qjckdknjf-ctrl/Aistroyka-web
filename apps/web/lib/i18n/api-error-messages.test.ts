import { describe, expect, it } from "vitest";
import { translateApiError } from "./api-error-messages";

const t = (key: string) => key;

describe("translateApiError", () => {
  it("maps known load and mutation errors and keeps unknown detail", () => {
    expect(translateApiError("Failed to load", t)).toBe("genericLoadFailed");
    expect(translateApiError("Failed to load portfolio", t)).toBe("genericLoadFailed");
    expect(translateApiError("Create failed", t)).toBe("createFailed");
    expect(translateApiError("Save failed", t)).toBe("saveFailed");
    expect(translateApiError("Not found", t)).toBe("notFound");
    expect(translateApiError("Invitation expired", t)).toBe("invitationExpired");
    expect(translateApiError("Invitation not found", t)).toBe("invitationNotFound");
    expect(translateApiError("Title is required", t)).toBe("Title is required");
    expect(translateApiError(undefined, t)).toBe("genericLoadFailed");
  });
});
