import { beforeEach, describe, expect, it, vi } from "vitest";
import { handleCheckoutCompleted, handleSubscriptionUpdated } from "./webhooks.handler";
const m = vi.hoisted(() => ({
  retrieve: vi.fn(),
  checkout: vi.fn(),
  entitlements: vi.fn(),
  billing: vi.fn(),
  credit: vi.fn(),
  seats: vi.fn(),
  syncBudget: vi.fn(),
}));
vi.mock("./stripe.client", () => ({ getStripeClient: () => ({ subscriptions: { retrieve: m.retrieve }, checkout: { sessions: { retrieve: m.checkout } } }) }));
vi.mock("./billing.service", () => ({ getBillingCustomer: m.billing, countOccupiedSeats: m.seats }));
vi.mock("./entitlements.service", () => ({ upsertEntitlements: m.entitlements }));
vi.mock("./ai-overage", async () => {
  const actual = await vi.importActual<typeof import("./ai-overage")>("./ai-overage");
  return {
    ...actual,
    creditAiOveragePack: m.credit,
    syncAiBudgetFromOveragePacks: m.syncBudget,
  };
});
function db(linked = "tenant-a", writeError: unknown = null) {
  const upsert = vi.fn().mockResolvedValue({ error: writeError });
  const delEq = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
  const del = vi.fn().mockReturnValue({ eq: delEq });
  const client = {
    from: vi.fn((table: string) => {
      if (table === "billing_checkout_requests") return { delete: del };
      return {
        upsert,
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: linked ? { tenant_id: linked } : null, error: null }),
          }),
        }),
      };
    }),
  };
  return { client: client as any, upsert, del };
}
function subscription(status = "active") {
  return { id: "sub-a", customer: "cus-a", status, metadata: { tenant_id: "tenant-a" }, items: { data: [{ price: { id: "price-a", metadata: { plan_code: "client_personal" } } }] } };
}
beforeEach(() => {
  vi.clearAllMocks();
  m.billing.mockResolvedValue(null);
  m.retrieve.mockResolvedValue(subscription());
  m.entitlements.mockResolvedValue({ error: null });
  m.credit.mockResolvedValue({ credited: true });
  m.seats.mockResolvedValue(1);
  m.syncBudget.mockResolvedValue(50);
});
describe("subscription reconciliation", () => {
  it("does not revoke a replacement when a canceled subscription is replayed", async () => {
    m.billing.mockResolvedValue({stripe_subscription_id:"sub-new"});
    m.retrieve.mockImplementation(async (id:string) => id === "sub-new" ? {...subscription(),id,created:200} : {...subscription("canceled"),created:100});
    const d=db(); await handleSubscriptionUpdated(d.client,{id:"sub-old"});
    expect(d.upsert).not.toHaveBeenCalled();expect(m.entitlements).not.toHaveBeenCalled();
  });
  it("links subscription arriving before checkout using server metadata", async () => {
    const d = db("");
    await handleSubscriptionUpdated(d.client, { id: "sub-a" });
    expect(d.upsert).toHaveBeenCalledWith(expect.objectContaining({ tenant_id: "tenant-a", stripe_customer_id: "cus-a", status: "active" }), expect.anything());
  });
  it("uses current Stripe status so a stale event cannot restore canceled access", async () => {
    m.retrieve.mockResolvedValue(subscription("canceled"));
    await handleSubscriptionUpdated(db().client, { id: "sub-a" });
    expect(m.entitlements).toHaveBeenCalledWith(expect.anything(), { tenant_id: "tenant-a", tier: "FREE", max_workers: 0 });
    expect(m.syncBudget).toHaveBeenCalledWith(
      expect.anything(),
      "tenant-a",
      expect.objectContaining({ tier: "FREE" })
    );
  });
  it("propagates billing write failures for Stripe retry", async () => {
    await expect(handleSubscriptionUpdated(db("tenant-a", { code: "DB_DOWN" }).client, { id: "sub-a" })).rejects.toThrow("persistence");
    expect(m.entitlements).toHaveBeenCalled();
  });
  it("propagates entitlement write failures for Stripe retry", async () => {
    m.entitlements.mockResolvedValue({ error: "DB_DOWN" });
    const d = db();
    await expect(handleSubscriptionUpdated(d.client, { id: "sub-a" })).rejects.toThrow("Entitlements");
    expect(d.upsert).not.toHaveBeenCalled();
  });
  it("rejects active sync when occupied seats exceed the purchased package", async () => {
    m.seats.mockResolvedValue(99);
    await expect(handleSubscriptionUpdated(db().client, { id: "sub-a" })).rejects.toThrow("billing_seat_limit");
    expect(m.entitlements).not.toHaveBeenCalled();
  });
  it("preserves negotiated seat capacity for Enterprise custom seats", async () => {
    m.retrieve.mockResolvedValue({
      ...subscription(),
      items: {
        data: [
          {
            price: {
              id: "price_enterprise_custom",
              metadata: { plan_code: "enterprise" },
            },
          },
        ],
      },
    });
    await handleSubscriptionUpdated(db().client, { id: "sub-a" });
    expect(m.entitlements).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenant_id: "tenant-a",
        tier: "ENTERPRISE",
      })
    );
    expect(m.entitlements.mock.calls[0][1]).not.toHaveProperty("max_workers");
  });
  it("retries legacy subscription events until checkout establishes the link", async () => {
    m.retrieve.mockResolvedValue({ ...subscription(), metadata: {} });
    await expect(handleSubscriptionUpdated(db("").client, { id: "sub-a" })).rejects.toThrow("not linked yet");
  });
  it("rejects a conflicting tenant association", async () => {
    await expect(handleSubscriptionUpdated(db("tenant-b").client, { id: "sub-a" })).rejects.toThrow("mismatch");
  });
  it("checkout reconciles paid subscription immediately", async () => {
    m.checkout.mockResolvedValue({ mode: "subscription", payment_status: "paid", client_reference_id: "tenant-a", customer: "cus-a", subscription: "sub-a" });
    await handleCheckoutCompleted(db().client, { id: "cs-a" });
    expect(m.retrieve).toHaveBeenCalledWith("sub-a");
    expect(m.entitlements).toHaveBeenCalled();
  });
  it("propagates checkout-slot release failures for Stripe retry", async () => {
    m.checkout.mockResolvedValue({
      mode: "subscription",
      payment_status: "paid",
      client_reference_id: "tenant-a",
      customer: "cus-a",
      subscription: "sub-a",
    });
    const delEq = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: { message: "DB_DOWN" } }) });
    const del = vi.fn().mockReturnValue({ eq: delEq });
    const client = {
      from: vi.fn((table: string) => {
        if (table === "billing_checkout_requests") return { delete: del };
        return {
          upsert: vi.fn().mockResolvedValue({ error: null }),
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { tenant_id: "tenant-a" }, error: null }),
            }),
          }),
        };
      }),
    };
    await expect(handleCheckoutCompleted(client as any, { id: "cs-a" })).rejects.toThrow(
      "Checkout slot release failed"
    );
  });
  it("unpaid async checkout grants no entitlements", async () => {
    m.checkout.mockResolvedValue({ mode: "subscription", payment_status: "unpaid" });
    await handleCheckoutCompleted(db().client, { id: "cs-a" });
    expect(m.entitlements).not.toHaveBeenCalled();
  });
  it("credits AI overage packs from one-time payment checkout", async () => {
    m.checkout.mockResolvedValue({
      id: "cs-overage",
      mode: "payment",
      payment_status: "paid",
      client_reference_id: "tenant-a",
      customer: "cus-a",
      metadata: { sku: "ai_overage_100", tenant_id: "tenant-a" },
      line_items: { data: [{ price: { id: "price_overage" } }] },
    });
    await handleCheckoutCompleted(db().client, { id: "cs-overage" });
    expect(m.credit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ tenantId: "tenant-a", checkoutSessionId: "cs-overage", photos: 100 })
    );
    expect(m.entitlements).not.toHaveBeenCalled();
  });
});
