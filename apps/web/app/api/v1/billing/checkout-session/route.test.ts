import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import * as tenant from "@/lib/tenant";
import { BILLING_503_BODY } from "@/lib/platform/billing/billing-responses";

const m = vi.hoisted(() => ({
  createAiOverageCheckoutSession: vi.fn(),
  resolveAiOveragePriceId: vi.fn(),
  createCheckoutSession: vi.fn(),
  isStripeConfigured: vi.fn(),
  getAdminClient: vi.fn(),
  emitAudit: vi.fn(),
}));

vi.mock("@/lib/tenant", () => ({
  getTenantContextFromRequest: vi.fn(),
  requireTenant: vi.fn(),
  authorize: vi.fn(),
  TenantRequiredError: class TenantRequiredError extends Error {
    constructor(message = "Tenant context required") {
      super(message);
      this.name = "TenantRequiredError";
    }
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({})),
}));

vi.mock("@/lib/supabase/admin", () => ({
  getAdminClient: m.getAdminClient,
}));

vi.mock("@/lib/platform/billing", () => ({
  createCheckoutSession: m.createCheckoutSession,
  isStripeConfigured: m.isStripeConfigured,
}));

vi.mock("@/lib/platform/billing/ai-overage", () => ({
  createAiOverageCheckoutSession: m.createAiOverageCheckoutSession,
  resolveAiOveragePriceId: m.resolveAiOveragePriceId,
}));

vi.mock("@/lib/observability/audit.service", () => ({
  emitAudit: m.emitAudit,
}));

vi.mock("@/lib/api/engine", () => ({
  createTenantAndOwnerMembershipForCurrentUser: vi.fn(),
}));

function checkoutRequest(body: Record<string, unknown> = {}) {
  return new Request("https://aistroyka.ai/api/v1/billing/checkout-session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: "https://aistroyka.ai",
    },
    body: JSON.stringify({
      plan_key: "ai_overage_100",
      success_url: "https://aistroyka.ai/en/billing?ai=ok",
      cancel_url: "https://aistroyka.ai/en/billing?ai=cancel",
      ...body,
    }),
  });
}

describe("POST /api/v1/billing/checkout-session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const { requireTenant, getTenantContextFromRequest, authorize } = tenant as unknown as {
      requireTenant: ReturnType<typeof vi.fn>;
      getTenantContextFromRequest: ReturnType<typeof vi.fn>;
      authorize: ReturnType<typeof vi.fn>;
    };
    getTenantContextFromRequest.mockResolvedValue({
      tenantId: "t1",
      userId: "u1",
      role: "owner",
    });
    requireTenant.mockImplementation(() => undefined);
    authorize.mockReturnValue(true);
    m.getAdminClient.mockReturnValue({});
    m.isStripeConfigured.mockReturnValue(true);
    m.resolveAiOveragePriceId.mockReturnValue("price_ai");
    m.emitAudit.mockResolvedValue(undefined);
  });

  it("returns TenantRequiredError messages for signed-out and workspace-less callers", async () => {
    const { TenantRequiredError, requireTenant, getTenantContextFromRequest } = tenant as unknown as {
      TenantRequiredError: new (message?: string) => Error;
      requireTenant: ReturnType<typeof vi.fn>;
      getTenantContextFromRequest: ReturnType<typeof vi.fn>;
    };
    getTenantContextFromRequest.mockResolvedValue({ tenantId: null, userId: null });
    requireTenant.mockImplementation(() => {
      throw new TenantRequiredError("Authentication required");
    });

    const signedOut = await POST(checkoutRequest());
    expect(signedOut.status).toBe(401);
    expect(await signedOut.json()).toEqual({ error: "Authentication required" });

    getTenantContextFromRequest.mockResolvedValue({ tenantId: null, userId: "u1" });
    requireTenant.mockImplementation(() => {
      throw new TenantRequiredError("User has no tenant membership");
    });

    const noTenant = await POST(checkoutRequest());
    expect(noTenant.status).toBe(401);
    expect(await noTenant.json()).toEqual({ error: "User has no tenant membership" });
  });

  it("returns checkout synchronization errors instead of a generic 503", async () => {
    m.createAiOverageCheckoutSession.mockRejectedValue(
      new Error("Payment is being synchronized; open billing")
    );

    const synchronizing = await POST(checkoutRequest());
    expect(synchronizing.status).toBe(409);
    expect(await synchronizing.json()).toEqual({
      error: "Payment is being synchronized; open billing",
    });

    m.createAiOverageCheckoutSession.mockRejectedValue(
      new Error("Checkout selection changed; please retry")
    );

    const changed = await POST(checkoutRequest());
    expect(changed.status).toBe(409);
    expect(await changed.json()).toEqual({
      error: "Checkout selection changed; please retry",
    });
  });

  it("keeps unexpected checkout failures as service_unavailable", async () => {
    m.createAiOverageCheckoutSession.mockRejectedValue(new Error("stripe exploded"));

    const res = await POST(checkoutRequest());
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual(BILLING_503_BODY);
  });
});
