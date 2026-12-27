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

  it("maps known field-daily and video-daily endpoint errors", () => {
    expect(translateApiError("work_date required (YYYY-MM-DD)", t)).toBe("fieldDailyWorkDateRequired");
    expect(translateApiError("note, structured fields, or media_refs required", t)).toBe(
      "fieldDailyBodyRequired"
    );
    expect(translateApiError("Only draft logs can be edited", t)).toBe("fieldDailyOnlyDraftEditable");
    expect(translateApiError("Only draft logs can be confirmed", t)).toBe(
      "fieldDailyOnlyDraftConfirmable"
    );
    expect(translateApiError("Confirm failed", t)).toBe("fieldDailyConfirmFailed");
    expect(translateApiError("Invalid JSON body", t)).toBe("invalidJson");
    expect(translateApiError("video_url must be https in production", t)).toBe("videoUrlHttpsRequired");
    expect(
      translateApiError(
        "Gemini is required for video daily analysis (set GOOGLE_AI_API_KEY or GEMINI_API_KEY)",
        t
      )
    ).toBe("geminiVideoDailyRequired");
  });
});
