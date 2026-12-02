import { beforeEach, describe, expect, it, vi } from "vitest";
import SubscribePage from "./page";

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  getAdminClient: vi.fn(),
  getActiveSubscriptionStateForUser: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(url); },
}));
vi.mock("next-intl/server", () => ({ setRequestLocale: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({}),
  getSessionUser: mocks.getSessionUser,
}));
vi.mock("@/lib/supabase/admin", () => ({ getAdminClient: mocks.getAdminClient }));
vi.mock("@/lib/platform/billing/subscription-gate", () => ({
  getActiveSubscriptionStateForUser: mocks.getActiveSubscriptionStateForUser,
}));
vi.mock("@/components/billing/SubscribePlansClient", () => ({
  SubscribePlansClient: () => null,
}));

function page(plan: string) {
  return SubscribePage({
    params: Promise.resolve({ locale: "es" }),
    searchParams: Promise.resolve({ plan }),
  });
}

describe("public pricing to subscription", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getAdminClient.mockReturnValue(null);
  });

  it.each(["starter", "team", "business"])("keeps %s selected through sign-in", async (plan) => {
    mocks.getSessionUser.mockResolvedValue(null);
    const next = encodeURIComponent(`/es/subscribe?plan=${plan}`);
    await expect(page(plan)).rejects.toThrow(`/es/login?next=${next}`);
  });

  it.each(["starter", "team", "business"])("renders checkout for %s after sign-in", async (plan) => {
    mocks.getSessionUser.mockResolvedValue({ id: "qa-user" });
    const result = await page(plan);
    expect(result.props).toMatchObject({ selectedPlanId: plan, hasActiveSubscription: false });
  });

  it("keeps Enterprise out of self-serve checkout", async () => {
    await expect(page("enterprise")).rejects.toThrow("/es/pricing/enterprise");
    expect(mocks.getSessionUser).not.toHaveBeenCalled();
  });

  it("keeps existing paid users on the dashboard", async () => {
    mocks.getSessionUser.mockResolvedValue({ id: "qa-user" });
    mocks.getAdminClient.mockReturnValue({});
    mocks.getActiveSubscriptionStateForUser.mockResolvedValue({
      hasActiveSubscription: true, hasDashboardAccess: true,
      billingStatus: "active", tenantId: "qa-tenant",
    });
    await expect(page("business")).rejects.toThrow("/es/dashboard");
  });
});
