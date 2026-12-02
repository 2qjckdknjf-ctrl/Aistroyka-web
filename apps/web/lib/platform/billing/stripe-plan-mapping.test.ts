import { afterEach, describe, expect, it } from "vitest";
import {
  planCodeToLegacyTier,
  resolveStripePriceMapping,
} from "./stripe-plan-mapping";
import { resolveTierFromSubscriptionItems } from "./webhooks.handler";

describe("stripe-plan-mapping", () => {
  afterEach(() => {
    delete process.env.STRIPE_PRICE_CLIENT_PERSONAL_MONTHLY;
    delete process.env.STRIPE_PRICE_TEAM_CONTRACTOR_MONTHLY;
    delete process.env.STRIPE_PRICE_EXTRA_USERS_MONTHLY;
  });

  it("maps paid Starter to PRO legacy tier never FREE", () => {
    expect(planCodeToLegacyTier("client_personal")).toBe("PRO");
    expect(planCodeToLegacyTier("team_contractor")).toBe("PRO");
    expect(planCodeToLegacyTier("business_operations")).toBe("ENTERPRISE");
  });

  it("resolves env price ids to plan", () => {
    process.env.STRIPE_PRICE_CLIENT_PERSONAL_MONTHLY = "price_starter_m";
    const r = resolveStripePriceMapping({ priceId: "price_starter_m" });
    expect(r).toEqual({ kind: "plan", planCode: "client_personal", legacyTier: "PRO" });
  });

  it("resolves metadata plan_code when env missing", () => {
    const r = resolveStripePriceMapping({
      priceId: "price_unknown_abc",
      priceMetadataPlanCode: "team_contractor",
    });
    expect(r).toEqual({ kind: "plan", planCode: "team_contractor", legacyTier: "PRO" });
  });

  it("returns unmapped instead of FREE", () => {
    const r = resolveStripePriceMapping({ priceId: "price_totally_unknown" });
    expect(r.kind).toBe("unmapped");
  });

  it("webhook helper skips unmapped and never yields FREE", () => {
    process.env.STRIPE_PRICE_CLIENT_PERSONAL_MONTHLY = "price_starter_m";
    expect(
      resolveTierFromSubscriptionItems([{ price: { id: "price_starter_m" } }])
    ).toBe("PRO");
    expect(
      resolveTierFromSubscriptionItems([{ price: { id: "price_nope" } }])
    ).toBeNull();
  });
});
