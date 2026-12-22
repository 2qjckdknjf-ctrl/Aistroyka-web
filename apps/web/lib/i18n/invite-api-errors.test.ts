import { describe, expect, it } from "vitest";
import { translateAcceptInviteError, translateInviteRole } from "./invite-api-errors";

const t = (key: string) => `t:${key}`;

describe("translateAcceptInviteError", () => {
  it("maps known accept-invite API errors", () => {
    expect(translateAcceptInviteError("Unauthorized", t)).toBe("t:acceptUnauthorized");
    expect(translateAcceptInviteError("Invitation expired", t)).toBe("t:acceptExpired");
    expect(
      translateAcceptInviteError("Invitation was sent to another email. Sign in with that account.", t)
    ).toBe("t:acceptWrongEmail");
    expect(
      translateAcceptInviteError("Unable to join the workspace. Try again or contact support.", t)
    ).toBe("t:acceptUnableToJoin");
  });

  it("maps workspace sync failures without leaking internal detail", () => {
    expect(
      translateAcceptInviteError("Failed to sync account membership: duplicate key", t)
    ).toBe("t:acceptWorkspaceUnavailable");
    expect(
      translateAcceptInviteError(
        "Tenant abc has no account_id. Stage 2.1 backfill required before invite accept.",
        t
      )
    ).toBe("t:acceptWorkspaceUnavailable");
  });

  it("falls back to the generic accept error", () => {
    expect(translateAcceptInviteError(undefined, t)).toBe("t:acceptError");
    expect(translateAcceptInviteError("unexpected backend text", t)).toBe("t:acceptError");
  });
});

describe("translateInviteRole", () => {
  it("maps known invitation roles", () => {
    expect(translateInviteRole("member", t)).toBe("t:member");
    expect(translateInviteRole("admin", t)).toBe("t:admin");
  });

  it("passes through unknown roles", () => {
    expect(translateInviteRole("stakeholder", t)).toBe("stakeholder");
    expect(translateInviteRole(undefined, t)).toBe("");
  });
});
