import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCheckoutSession } from "./billing.service";

const m = vi.hoisted(() => ({
  create: vi.fn(),
  lookup: vi.fn(),
  customer: vi.fn(),
  list: vi.fn(),
  save: vi.fn(),
  members: vi.fn(),
  tenant: vi.fn(),
}));

vi.mock("./checkout-request", () => ({
  checkoutRequest: (_db: unknown, _stripe: unknown, _id: unknown, params: unknown) => m.create(params),
}));
vi.mock("./stripe.client", () => ({
  getStripeClient: () => ({ customers: { create: m.customer }, subscriptions: { list: m.list } }),
}));
vi.mock("./stripe-plan-mapping", () => ({
  resolveStripePriceMapping: () => ({ kind: "plan", planCode: "client_personal", legacyTier: "PRO" }),
}));
vi.mock("./commercial-packages", () => ({
  COMMERCIAL_PACKAGES: [{ planCode: "client_personal", seatsIncluded: 3 }],
}));

const db = {
  from: (table: string) => {
    if (table === "tenant_members") {
      return { select: () => ({ eq: m.members }) };
    }
    if (table === "tenants") {
      return { select: () => ({ eq: () => ({ maybeSingle: m.tenant }) }) };
    }
    return {
      upsert: m.save,
      select: () => ({ eq: () => ({ maybeSingle: m.lookup }) }),
    };
  },
} as any;

const input = {
  tenantId: "tenant-a",
  successUrl: "https://example.com/success",
  cancelUrl: "https://example.com/cancel",
  priceId: "price-a",
  metadata: { plan_code: "client_personal" },
};

beforeEach(() => {
  vi.resetAllMocks();
  m.customer.mockResolvedValue({ id: "cus-a" });
  m.save.mockResolvedValue({ error: null });
  m.list.mockReturnValue([]);
  m.lookup.mockResolvedValue({ data: null, error: null });
  m.create.mockResolvedValue({ url: "https://checkout.stripe.com/test" });
  m.members.mockResolvedValue({ data: [{ user_id: "u1" }], error: null });
  m.tenant.mockResolvedValue({ data: { user_id: "u1" }, error: null });
});

describe("checkout creation", () => {
  it("blocks another checkout before the active-subscription webhook arrives", async () => {
    m.lookup.mockResolvedValue({ data: { stripe_customer_id: "cus-a" }, error: null });
    m.list.mockReturnValue([{ status: "active" }]);
    expect((await createCheckoutSession(db, input)).url).toBeUndefined();
    expect(m.create).not.toHaveBeenCalled();
  });
  it("binds subscription metadata and collects billing address", async () => {
    await createCheckoutSession(db, input);
    expect(m.create).toHaveBeenCalledWith(
      expect.objectContaining({
        subscription_data: { metadata: expect.objectContaining({ tenant_id: "tenant-a" }) },
        billing_address_collection: "required",
      })
    );
  });
  it("does not create a checkout when billing storage cannot be read", async () => {
    m.lookup.mockResolvedValue({ data: null, error: { code: "DB_DOWN" } });
    await expect(createCheckoutSession(db, input)).rejects.toThrow("unavailable");
    expect(m.create).not.toHaveBeenCalled();
  });
  it("rejects a second subscription for an already subscribed tenant", async () => {
    m.lookup.mockResolvedValue({
      data: { stripe_subscription_id: "sub-a", status: "active" },
      error: null,
    });
    expect((await createCheckoutSession(db, input)).url).toBeUndefined();
    expect(m.create).not.toHaveBeenCalled();
  });
  it("rejects checkout when occupied seats exceed the selected package", async () => {
    m.members.mockResolvedValue({
      data: [{ user_id: "u1" }, { user_id: "u2" }, { user_id: "u3" }, { user_id: "u4" }],
      error: null,
    });
    m.tenant.mockResolvedValue({ data: { user_id: "u1" }, error: null });
    const result = await createCheckoutSession(db, input);
    expect(result.url).toBeUndefined();
    expect(result.error).toMatch(/4 members/);
    expect(m.create).not.toHaveBeenCalled();
  });
});
