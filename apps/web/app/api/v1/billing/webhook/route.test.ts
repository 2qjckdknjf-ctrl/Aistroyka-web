import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
const m = vi.hoisted(() => ({ verify: vi.fn(), subscription: vi.fn(), checkout: vi.fn(), insert: vi.fn(), lookup: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ getAdminClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: m.lookup }) }), insert: m.insert }) }) }));
vi.mock("@/lib/platform/billing/webhooks.handler", () => ({ verifyWebhookEvent: m.verify, handleSubscriptionUpdated: m.subscription, handleCheckoutCompleted: m.checkout, isWebhookConfigured: () => true }));
const request = () => new Request("https://example.com/api/v1/billing/webhook", { method: "POST", body: "{}" });
beforeEach(() => {
 vi.resetAllMocks();
 m.verify.mockReturnValue({ id: "evt-a", type: "customer.subscription.updated", data: { object: { id: "sub-a" } } });
 m.lookup.mockResolvedValue({ data: null, error: null });
 m.insert.mockResolvedValue({ error: null });
});
describe("webhook durable completion", () => {
 it("failed processing does not mark the event done and a retry succeeds", async () => {
  m.subscription.mockRejectedValueOnce(new Error("DB unavailable"));
  expect((await POST(request())).status).toBe(500);
  expect(m.insert).not.toHaveBeenCalled();
  expect((await POST(request())).status).toBe(200);
  expect(m.subscription).toHaveBeenCalledTimes(2);
  expect(m.insert).toHaveBeenCalledTimes(1);
 });
 it("handles subscription deletion", async () => {
  m.verify.mockReturnValue({ id: "evt-d", type: "customer.subscription.deleted", data: { object: { id: "sub-a" } } });
  expect((await POST(request())).status).toBe(200);
  expect(m.subscription).toHaveBeenCalledWith(expect.anything(), { id: "sub-a" });
 });
 it("handles asynchronous payment success", async () => {
  m.verify.mockReturnValue({ id: "evt-s", type: "checkout.session.async_payment_succeeded", data: { object: { id: "cs-a" } } });
  expect((await POST(request())).status).toBe(200);
  expect(m.checkout).toHaveBeenCalled();
 });
 it("does not process a completed duplicate", async () => {
  m.lookup.mockResolvedValue({ data: { event_id: "evt-a" }, error: null });
  expect((await POST(request())).status).toBe(200);
  expect(m.subscription).not.toHaveBeenCalled();
 });
 it("rejects invalid signatures", async () => {
  m.verify.mockReturnValue(null);
  expect((await POST(request())).status).toBe(400);
  expect(m.insert).not.toHaveBeenCalled();
 });
 it("fails closed if the completion store cannot be read", async () => {
  m.lookup.mockResolvedValue({ data: null, error: { code: "DB_DOWN" } });
  expect((await POST(request())).status).toBe(500);
  expect(m.subscription).not.toHaveBeenCalled();
 });
});
