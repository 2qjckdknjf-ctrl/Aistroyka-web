import { afterEach, describe, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { verifyWebhookEvent } from "./webhooks.handler";
// Real SDK signature verification with synthetic keys; no HTTP calls.
vi.mock("./stripe.client", () => ({ getStripeClient: () => new Stripe("sk_test_signature_fixture") }));
afterEach(() => vi.unstubAllEnvs());
describe("webhook signature verification", () => {
  it("accepts a signed payload and rejects modification or the wrong secret", async () => {
    const secret = "whsec_local_fixture";
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    const payload = JSON.stringify({ id: "evt_fixture", object: "event", type: "customer.subscription.updated", data: { object: { id: "sub_fixture" } } });
    const header = Stripe.webhooks.generateTestHeaderString({ payload, secret });
    expect((await verifyWebhookEvent(payload, header))?.id).toBe("evt_fixture");
    expect(await verifyWebhookEvent(payload + " ", header)).toBeNull();
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_other_fixture");
    expect(await verifyWebhookEvent(payload, header)).toBeNull();
  });
});
