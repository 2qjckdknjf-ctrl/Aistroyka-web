import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCheckoutSession } from "./billing.service";
const m = vi.hoisted(() => ({ create: vi.fn(), lookup: vi.fn() }));
vi.mock("./stripe.client", () => ({ getStripeClient: () => ({ checkout: { sessions: { create: m.create } } }) }));
const db = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: m.lookup }) }) }) } as any;
const input = { tenantId: "tenant-a", successUrl: "https://example.com/success", cancelUrl: "https://example.com/cancel", priceId: "price-a" };
beforeEach(() => { vi.resetAllMocks(); m.lookup.mockResolvedValue({ data: null, error: null }); m.create.mockResolvedValue({ url: "https://checkout.stripe.com/test" }); });
describe("checkout creation", () => {
 it("binds subscription metadata and collects billing address", async () => {
  await createCheckoutSession(db, input);
  expect(m.create).toHaveBeenCalledWith(expect.objectContaining({ subscription_data: { metadata: { tenant_id: "tenant-a" } }, billing_address_collection: "required" }));
 });
 it("does not create a checkout when billing storage cannot be read", async () => {
  m.lookup.mockResolvedValue({ data: null, error: { code: "DB_DOWN" } });
  await expect(createCheckoutSession(db, input)).rejects.toThrow("unavailable");
  expect(m.create).not.toHaveBeenCalled();
 });
 it("rejects a second subscription for an already subscribed tenant", async () => {
  m.lookup.mockResolvedValue({ data: { stripe_subscription_id: "sub-a", status: "active" }, error: null });
  expect((await createCheckoutSession(db, input)).url).toBeUndefined();
  expect(m.create).not.toHaveBeenCalled();
 });
});
