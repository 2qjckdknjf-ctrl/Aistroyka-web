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
    const supabase = { from: () => ({ insert }) } as any;
    expect(await creditAiOveragePack(supabase, { tenantId: "t1", checkoutSessionId: "cs1" })).toEqual({
      credited: true,
    });
    expect(await creditAiOveragePack(supabase, { tenantId: "t1", checkoutSessionId: "cs1" })).toEqual({
      credited: false,
    });
  });
});
