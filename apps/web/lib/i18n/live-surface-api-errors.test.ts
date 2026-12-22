import { describe, expect, it } from "vitest";
import {
  translateCheckoutError,
  translateOnboardingError,
  translateSupportError,
} from "./live-surface-api-errors";

function t(key: string, values?: Record<string, string | number | Date>): string {
  if (!values) return key;
  return `${key}:${JSON.stringify(values)}`;
}

describe("translateCheckoutError", () => {
  it("maps known checkout failures and keeps the generic fallback", () => {
    expect(translateCheckoutError("Authentication required", t)).toBe("errors.unauthorized");
    expect(translateCheckoutError("Insufficient rights", t)).toBe("errors.insufficientRights");
    expect(translateCheckoutError("service_unavailable", t)).toBe("errors.billingUnavailable");
    expect(translateCheckoutError("Manage the existing subscription in billing", t)).toBe(
      "errors.existingSubscription"
    );
    expect(translateCheckoutError("Price for plan_key 'starter' is not configured", t)).toBe(
      "errors.planNotConfigured"
    );
    expect(
      translateCheckoutError(
        "Workspace has 5 members; selected plan includes 3 seats. Remove members or choose a larger plan.",
        t
      )
    ).toBe('errors.seatLimit:{"occupied":5,"included":3}');
    expect(translateCheckoutError("unexpected vendor text", t)).toBe("errors.generic");
    expect(translateCheckoutError(undefined, t)).toBe("errors.generic");
  });
});

describe("translateSupportError", () => {
  it("maps support API errors and falls back to the caller key", () => {
    expect(translateSupportError("Unable to create ticket.", t, "createFailed")).toBe(
      "errors.unableToCreateTicket"
    );
    expect(translateSupportError("Unable to save support message.", t, "sendFailed")).toBe(
      "errors.unableToSaveMessage"
    );
    expect(translateSupportError("raw english", t, "createFailed")).toBe("createFailed");
  });
});

describe("translateOnboardingError", () => {
  it("maps invitation and workspace onboarding errors", () => {
    expect(translateOnboardingError("Invitation expired", t)).toBe("errors.invitationExpired");
    expect(
      translateOnboardingError("Invitation was sent to another email. Sign in with that account.", t)
    ).toBe("errors.invitationWrongEmail");
    expect(translateOnboardingError("Unable to create workspace.", t)).toBe(
      "errors.unableToCreateWorkspace"
    );
    expect(translateOnboardingError("mystery", t)).toBe("defaultError");
  });
});
