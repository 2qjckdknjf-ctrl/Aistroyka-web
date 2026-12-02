import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCheckoutSession } from "./billing.service";
const m = vi.hoisted(() => ({ create: vi.fn(), lookup: vi.fn(), customer: vi.fn(), list: vi.fn(), save: vi.fn() }));
vi.mock("./checkout-request", () => ({ checkoutRequest: (_db:unknown,_stripe:unknown,_id:unknown,params:unknown) => m.create(params) }));
vi.mock("./stripe.client", () => ({ getStripeClient: () => ({ customers:{create:m.customer}, subscriptions:{list:m.list} }) }));
const db = { from: () => ({ upsert:m.save, select: () => ({ eq: () => ({ maybeSingle: m.lookup }) }) }) } as any;
const input = { tenantId: "tenant-a", successUrl: "https://example.com/success", cancelUrl: "https://example.com/cancel", priceId: "price-a" };
beforeEach(() => { vi.resetAllMocks(); m.customer.mockResolvedValue({id:"cus-a"}); m.save.mockResolvedValue({error:null}); m.list.mockReturnValue([]); m.lookup.mockResolvedValue({ data: null, error: null }); m.create.mockResolvedValue({ url: "https://checkout.stripe.com/test" }); });
describe("checkout creation", () => {
 it("blocks another checkout before the active-subscription webhook arrives", async () => {
  m.lookup.mockResolvedValue({data:{stripe_customer_id:"cus-a"},error:null});
  m.list.mockReturnValue([{status:"active"}]);
  expect((await createCheckoutSession(db,input)).url).toBeUndefined();expect(m.create).not.toHaveBeenCalled();
 });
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
