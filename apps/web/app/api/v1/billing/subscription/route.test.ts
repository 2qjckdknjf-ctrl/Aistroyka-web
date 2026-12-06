import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getTenantContextFromRequest: vi.fn(),
  authorize: vi.fn(),
  getAdminClient: vi.fn(),
  loadManagedSubscription: vi.fn(),
  manageSubscription: vi.fn(),
  occupiedSeats: vi.fn(),
  subscriptionSelection: vi.fn(),
  sumAiOverageCredits: vi.fn(),
  getBillingChange: vi.fn(),
  BillingChangeError: class BillingChangeError extends Error {
    code: string;
    status: number;
    constructor(code: string, status = 409) {
      super(code);
      this.code = code;
      this.status = status;
    }
  },
}));

vi.mock("@/lib/tenant", () => ({
  getTenantContextFromRequest: m.getTenantContextFromRequest,
  authorize: m.authorize,
}));
vi.mock("@/lib/supabase/admin", () => ({ getAdminClient: m.getAdminClient }));
vi.mock("@/lib/platform/billing/subscription-management", () => ({
  BillingChangeError: m.BillingChangeError,
  loadManagedSubscription: m.loadManagedSubscription,
  manageSubscription: m.manageSubscription,
  occupiedSeats: m.occupiedSeats,
  subscriptionSelection: m.subscriptionSelection,
}));
vi.mock("@/lib/platform/billing/ai-overage", () => ({
  sumAiOverageCredits: m.sumAiOverageCredits,
}));
vi.mock("@/lib/platform/billing/commercial-packages", () => ({
  EXTRA_SEAT: { aiPhotosPerUnit: 10 },
}));
vi.mock("@/lib/platform/billing/billing-change-store", () => ({
  getBillingChange: m.getBillingChange,
  retireStaleBillingChange: vi.fn().mockResolvedValue(undefined),
}));

import { GET } from "./route";

describe("GET /api/v1/billing/subscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.getTenantContextFromRequest.mockResolvedValue({ userId: "u1", tenantId: "t1" });
    m.authorize.mockReturnValue(true);
    m.getAdminClient.mockReturnValue({});
    m.getBillingChange.mockResolvedValue(null);
    m.sumAiOverageCredits.mockResolvedValue(100);
    m.occupiedSeats.mockResolvedValue(12);
  });

  it("returns selfServe=false for Enterprise/custom seats so portal remains usable", async () => {
    m.loadManagedSubscription.mockResolvedValue({
      sub: {
        status: "active",
        current_period_end: 1_700_000_000,
        schedule: null,
        pending_update: null,
        cancel_at_period_end: false,
      },
    });
    m.subscriptionSelection.mockImplementation(() => {
      throw new m.BillingChangeError("unsupported_subscription", 409);
    });

    const res = await GET(new Request("https://aistroyka.ai/api/v1/billing/subscription"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.subscription).toMatchObject({
      selfServe: false,
      status: "active",
      aiOverage: 100,
      aiTotal: 100,
      used: 12,
    });
  });

  it("returns selfServe=true for catalog-managed subscriptions", async () => {
    m.loadManagedSubscription.mockResolvedValue({
      sub: {
        status: "active",
        current_period_end: 1_700_000_000,
        schedule: null,
        pending_update: null,
        cancel_at_period_end: false,
      },
    });
    m.subscriptionSelection.mockReturnValue({
      plan: { id: "starter", aiPhotosMonthly: 300 },
      extraSeats: 0,
      seats: 3,
      cycle: "monthly",
    });

    const res = await GET(new Request("https://aistroyka.ai/api/v1/billing/subscription"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.subscription).toMatchObject({
      selfServe: true,
      plan: "starter",
      aiIncluded: 300,
      aiOverage: 100,
      aiTotal: 400,
    });
  });
});
