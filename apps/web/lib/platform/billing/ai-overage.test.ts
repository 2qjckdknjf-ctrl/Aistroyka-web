import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  creditAiOveragePack,
  isAiOverageCheckoutSession,
  resolveAiOveragePriceId,
  sumAiOverageCredits,
} from "./ai-overage";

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

  it("sums purchased photo credits", async () => {
    const supabase = {
      from: () => ({
        select: () => ({
          eq: async () => ({ data: [{ photos: 100 }, { photos: 100 }], error: null }),
        }),
      }),
    } as any;
    expect(await sumAiOverageCredits(supabase, "tenant-a")).toBe(200);
  });

  it("credits once and treats duplicate session inserts as no-ops", async () => {
    const insert = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { code: "23505" } });
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const del = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
    const supabase = {
      from: (table: string) => {
        if (table === "billing_ai_overage_credits") return { insert };
        if (table === "entitlements") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { tier: "PRO", ai_budget_usd: 10 }, error: null }),
              }),
            }),
            upsert,
          };
        }
        if (table === "billing_checkout_requests") return { delete: del };
        return {};
      },
    } as any;
    expect(await creditAiOveragePack(supabase, { tenantId: "t1", checkoutSessionId: "cs1" })).toEqual({
      credited: true,
    });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ tenant_id: "t1", ai_budget_usd: 19 }),
      expect.anything()
    );
    expect(await creditAiOveragePack(supabase, { tenantId: "t1", checkoutSessionId: "cs1" })).toEqual({
      credited: false,
    });
  });
});
