import { describe, expect, it } from "vitest";
import { mapBillingCabinetError } from "./billing-cabinet-api-errors";

describe("mapBillingCabinetError", () => {
  it("passes through existing billingPage error codes", () => {
    expect(mapBillingCabinetError("owner_required")).toBe("owner_required");
    expect(mapBillingCabinetError("unauthorized")).toBe("unauthorized");
    expect(mapBillingCabinetError("invalid_origin")).toBe("invalid_origin");
  });

  it("maps checkout English errors used by the AI pack flow", () => {
    expect(mapBillingCabinetError("Unauthorized")).toBe("unauthorized");
    expect(mapBillingCabinetError("Authentication required")).toBe("unauthorized");
    expect(mapBillingCabinetError("User has no tenant membership")).toBe("unauthorized");
    expect(mapBillingCabinetError("Insufficient rights")).toBe("owner_required");
    expect(mapBillingCabinetError("Invalid return URL")).toBe("invalid_return_url");
    expect(mapBillingCabinetError("Payment is being synchronized; open billing")).toBe(
      "payment_synchronizing"
    );
    expect(mapBillingCabinetError("Checkout selection changed; please retry")).toBe(
      "checkout_selection_changed"
    );
    expect(mapBillingCabinetError("Subscription must be active to buy AI packs")).toBe(
      "subscription_inactive"
    );
    expect(mapBillingCabinetError("Choose a paid plan first")).toBe("no_subscription");
    expect(mapBillingCabinetError("AI overage price is not configured")).toBe("plan_not_configured");
    expect(mapBillingCabinetError("Price for plan_key 'ai_overage_100' is not configured")).toBe(
      "plan_not_configured"
    );
  });

  it("falls back to billing_unavailable for unknown text", () => {
    expect(mapBillingCabinetError(undefined)).toBe("billing_unavailable");
    expect(mapBillingCabinetError("unexpected backend text")).toBe("billing_unavailable");
  });
});
