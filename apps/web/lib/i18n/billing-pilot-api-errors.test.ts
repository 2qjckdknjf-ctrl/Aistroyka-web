import { describe, expect, it } from "vitest";
import { translateBillingPilotError } from "./billing-pilot-api-errors";

const t = (key: string) => `t:${key}`;

describe("translateBillingPilotError", () => {
  it("maps known billing-pilot API errors", () => {
    expect(translateBillingPilotError("workspaceId must be valid UUID", t)).toBe(
      "t:billingPilotWorkspaceInvalid"
    );
    expect(translateBillingPilotError("Failed to load diagnostics", t)).toBe("t:failedToFetch");
    expect(translateBillingPilotError("forbidden", t)).toBe("t:billingPilotForbidden");
    expect(
      translateBillingPilotError(
        "Workspace not in DB pilot cohort (may be env-only; remove from BILLING_PILOT_WORKSPACE_IDS)",
        t
      )
    ).toBe("t:billingPilotNotInCohort");
  });

  it("falls back to the generic unknown error", () => {
    expect(translateBillingPilotError(undefined, t)).toBe("t:unknownError");
    expect(translateBillingPilotError("duplicate key value", t)).toBe("t:unknownError");
  });
});
