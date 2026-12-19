import { describe, expect, it } from "vitest";
import { normalizeToQueryError } from "@/lib/engine/normalizeError";
import { localizeQueryBoundaryError } from "./query-boundary-copy";

const tErr = (key: string) => `err:${key}`;
const tDetail = (key: string) => `detail:${key}`;

describe("localizeQueryBoundaryError", () => {
  it("maps generic and known API errors and keeps unknown detail", () => {
    expect(localizeQueryBoundaryError("Failed to load", tErr, tDetail)).toBe("err:genericLoadFailed");
    expect(localizeQueryBoundaryError(new Error("Failed to fetch"), tErr, tDetail)).toBe("err:genericLoadFailed");
    expect(localizeQueryBoundaryError(new Error("Insufficient rights"), tErr, tDetail)).toBe(
      "err:insufficientRights"
    );
    expect(localizeQueryBoundaryError(new Error("Title is required"), tErr, tDetail)).toBe(
      "Title is required"
    );
    expect(localizeQueryBoundaryError(null, tErr, tDetail)).toBe("detail:somethingWentWrong");
  });

  it("localizes engine error kinds without using the raw engine message", () => {
    expect(
      localizeQueryBoundaryError(
        normalizeToQueryError({
          kind: "timeout",
          status: 504,
          requestId: "req",
          message: "Gateway timeout",
          retryable: true,
        }),
        tErr,
        tDetail
      )
    ).toBe("detail:requestTimedOutTryAgain");
  });
});
