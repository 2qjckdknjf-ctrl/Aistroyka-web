import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  creditAiOveragePack,
  isAiOverageCheckoutSession,
  resolveAiOveragePriceId,
  sumAiOverageCredits,
} from "./ai-overage";

vi.mock("../subscription/limits", () => ({
  getLimitsForTier: (tier: string) => ({
    tier,
    monthly_ai_budget_usd: tier === "PRO" ? 50 : tier === "ENTERPRISE" ? 500 : 5,
    per_minute_rate_limit_tenant: 10,
    per_minute_rate_limit_ip: 5,
    max_projects: 20,
    max_workers: 15,
    storage_limit_gb: 10,
  }),
  DEFAULT_TIER: "FREE",
}));

describe("ai overage helpers", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it("reads the locked Stripe price env key", () => {
    vi.stubEnv("STRIPE_PRICE_AI_OVERAGE_100", " price_overage ");
    expect(resolveAiOveragePriceId()).toBe("price_overage");
  });

  it("detects payment checkout sessions for the overage SKU", () => {
    expect(
      isAiOverageCheckoutSession({
        mode: "payment",
        metadata: { sku: "ai_overage_100" },
      })
    ).toBe(true);
    expect(isAiOverageCheckoutSession({ mode: "subscription", metadata: { sku: "ai_overage_100" } })).toBe(false);
  });

  it("sums purchased photo credits for the current period only", async () => {
    const gte = vi.fn(async () => ({ data: [{ photos: 100 }], error: null }));
    const supabase = {
      from: (table: string) => {
        if (table === "billing_customers") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { current_period_start: "2026-12-01T00:00:00.000Z" },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "billing_ai_overage_credits") {
          return {
            select: () => ({
              eq: () => ({ gte }),
            }),
          };
        }
        return {};
      },
    } as any;
    expect(await sumAiOverageCredits(supabase, "tenant-a")).toBe(100);
    expect(gte).toHaveBeenCalledWith("created_at", "2026-12-01T00:00:00.000Z");
  });

  it("credits pack on top of tier budget and finishes interrupted duplicate deliveries", async () => {
    const insert = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { code: "23505" } });
    const update = vi.fn().mockReturnValue({
      eq: () => ({
        select: async () => ({ data: [{ tenant_id: "t1" }], error: null }),
      }),
    });
    const delSession = vi.fn().mockResolvedValue({ error: null });
    const delTenant = vi.fn().mockReturnValue({ eq: delSession });
    const del = vi.fn().mockReturnValue({ eq: delTenant });
    let photoRows = [{ photos: 100 }];
    const supabase = {
      from: (table: string) => {
        if (table === "billing_customers") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { current_period_start: null }, error: null }),
              }),
            }),
          };
        }
        if (table === "billing_ai_overage_credits") {
          return {
            insert: async (row: { photos: number }) => {
              const result = await insert(row);
              if (!result.error) photoRows = [...photoRows.filter(Boolean), { photos: row.photos }];
              // After first insert mock above already seeded; keep sum stable for sync.
              photoRows = [{ photos: 100 }];
              return result;
            },
            select: () => ({
              eq: async () => ({ data: photoRows, error: null }),
            }),
          };
        }
        if (table === "entitlements") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { tier: "PRO", ai_budget_usd: null }, error: null }),
              }),
            }),
            update,
          };
        }
        if (table === "billing_checkout_requests") return { delete: del };
        return {};
      },
    } as any;
    expect(await creditAiOveragePack(supabase, { tenantId: "t1", checkoutSessionId: "cs1" })).toEqual({
      credited: true,
    });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ ai_budget_usd: 59 })
    );
    expect(await creditAiOveragePack(supabase, { tenantId: "t1", checkoutSessionId: "cs1" })).toEqual({
      credited: false,
    });
    // Duplicate delivery still syncs budget and releases the checkout slot.
    expect(update).toHaveBeenCalledTimes(2);
    expect(del).toHaveBeenCalled();
  });

  it("throws when checkout-slot deletion fails so Stripe can retry", async () => {
    const supabase = {
      from: (table: string) => {
        if (table === "billing_ai_overage_credits") {
          return {
            insert: async () => ({ error: { code: "23505" } }),
            select: () => ({
              eq: async () => ({ data: [{ photos: 100 }], error: null }),
            }),
          };
        }
        if (table === "billing_customers") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { current_period_start: null }, error: null }),
              }),
            }),
          };
        }
        if (table === "entitlements") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { tier: "PRO" }, error: null }),
              }),
            }),
            update: () => ({
              eq: () => ({
                select: async () => ({ data: [{ tenant_id: "t1" }], error: null }),
              }),
            }),
          };
        }
        if (table === "billing_checkout_requests") {
          return {
            delete: () => ({
              eq: () => ({
                eq: async () => ({ error: { message: "db_down" } }),
              }),
            }),
          };
        }
        return {};
      },
    } as any;
    await expect(
      creditAiOveragePack(supabase, { tenantId: "t1", checkoutSessionId: "cs1" })
    ).rejects.toThrow("checkout release");
  });
});
