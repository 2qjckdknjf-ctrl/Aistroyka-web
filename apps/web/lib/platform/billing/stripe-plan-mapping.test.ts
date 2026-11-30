import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import {
  planCodeToLegacyTier,
  resolveStripePriceMapping,
} from "./stripe-plan-mapping";
import {
  entitlementsTierForSubscriptionStatus,
  handleSubscriptionUpdated,
  resolveTierFromSubscriptionItems,
} from "./webhooks.handler";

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

  it("keeps a paid tier only while the subscription is active or trialing", () => {
    expect(entitlementsTierForSubscriptionStatus("active", "PRO")).toBe("PRO");
    expect(entitlementsTierForSubscriptionStatus("Trialing", "ENTERPRISE")).toBe("ENTERPRISE");
    expect(entitlementsTierForSubscriptionStatus("canceled", "PRO")).toBe("FREE");
    expect(entitlementsTierForSubscriptionStatus("incomplete", "ENTERPRISE")).toBe("FREE");
    expect(entitlementsTierForSubscriptionStatus("past_due", "PRO")).toBe("FREE");
    expect(entitlementsTierForSubscriptionStatus("active", null)).toBeNull();
    expect(entitlementsTierForSubscriptionStatus("canceled", null)).toBeNull();
  });
});

describe("handleSubscriptionUpdated entitlements", () => {
  afterEach(() => {
    delete process.env.STRIPE_PRICE_CLIENT_PERSONAL_MONTHLY;
  });

  function clientRecordingEntitlements(): {
    supabase: SupabaseClient;
    tiers: string[];
  } {
    const tiers: string[] = [];
    const supabase = {
      from(table: string) {
        if (table === "billing_customers") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { tenant_id: "tenant-1" } }),
              }),
            }),
            upsert: async () => ({ error: null }),
          };
        }
        return {
          upsert: async (row: { tier: string }) => {
            tiers.push(row.tier);
            return { error: null };
          },
        };
      },
    };
    return { supabase: supabase as unknown as SupabaseClient, tiers };
  }

  it("writes FREE when a mapped price arrives on a canceled subscription", async () => {
    process.env.STRIPE_PRICE_CLIENT_PERSONAL_MONTHLY = "price_starter_m";
    const { supabase, tiers } = clientRecordingEntitlements();
    await handleSubscriptionUpdated(supabase, {
      id: "sub_1",
      customer: "cus_1",
      status: "canceled",
      items: { data: [{ price: { id: "price_starter_m" } }] },
    });
    expect(tiers).toEqual(["FREE"]);
  });

  it("does not grant PRO from an incomplete subscription", async () => {
    process.env.STRIPE_PRICE_CLIENT_PERSONAL_MONTHLY = "price_starter_m";
    const { supabase, tiers } = clientRecordingEntitlements();
    await handleSubscriptionUpdated(supabase, {
      id: "sub_1",
      customer: "cus_1",
      status: "incomplete",
      items: { data: [{ price: { id: "price_starter_m" } }] },
    });
    expect(tiers).toEqual(["FREE"]);
  });

  it("writes the paid tier when the subscription is active", async () => {
    process.env.STRIPE_PRICE_CLIENT_PERSONAL_MONTHLY = "price_starter_m";
    const { supabase, tiers } = clientRecordingEntitlements();
    await handleSubscriptionUpdated(supabase, {
      id: "sub_1",
      customer: "cus_1",
      status: "active",
      items: { data: [{ price: { id: "price_starter_m" } }] },
    });
    expect(tiers).toEqual(["PRO"]);
  });
});
