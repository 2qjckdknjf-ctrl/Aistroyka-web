import { afterEach, describe, expect, it, vi } from "vitest";

describe("isDashboardSubscriptionGateEnforced", () => {
  afterEach(() => {
    delete process.env.SUBSCRIPTION_GATE_DASHBOARD;
    vi.resetModules();
  });

  it("defaults to enforced when env is unset", async () => {
    const { isDashboardSubscriptionGateEnforced } = await import("./subscription-gate");
    expect(isDashboardSubscriptionGateEnforced()).toBe(true);
  });

  it("relax when SUBSCRIPTION_GATE_DASHBOARD=pilot", async () => {
    process.env.SUBSCRIPTION_GATE_DASHBOARD = "pilot";
    vi.resetModules();
    const { isDashboardSubscriptionGateEnforced } = await import("./subscription-gate");
    expect(isDashboardSubscriptionGateEnforced()).toBe(false);
  });

  it("relax when value is off with whitespace (trim + lower)", async () => {
    process.env.SUBSCRIPTION_GATE_DASHBOARD = " OFF ";
    vi.resetModules();
    const { isDashboardSubscriptionGateEnforced } = await import("./subscription-gate");
    expect(isDashboardSubscriptionGateEnforced()).toBe(false);
  });
});

describe("dashboardAccessFromBillingAndPilot", () => {
  it("allows dashboard when either subscription or pilot cohort is true", async () => {
    const { dashboardAccessFromBillingAndPilot } = await import("./subscription-gate");
    expect(dashboardAccessFromBillingAndPilot(true, false)).toBe(true);
    expect(dashboardAccessFromBillingAndPilot(false, true)).toBe(true);
    expect(dashboardAccessFromBillingAndPilot(true, true)).toBe(true);
    expect(dashboardAccessFromBillingAndPilot(false, false)).toBe(false);
  });
});

describe("getActiveSubscriptionStateForUser", () => {
  it("throws when billing_customers read fails so layout can fail-open", async () => {
    vi.resetModules();
    vi.doMock("@/lib/platform/billing-readiness/billing-pilot.repository", () => ({
      getWorkspacePilotStatus: vi.fn().mockResolvedValue({ inCohort: false }),
    }));
    const { getActiveSubscriptionStateForUser } = await import("./subscription-gate");
    const supabase = {
      from: (table: string) => {
        if (table === "tenants") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "t1" }, error: null }),
              }),
            }),
          };
        }
        if (table === "billing_customers") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: { message: "db down" } }),
              }),
            }),
          };
        }
        if (table === "entitlements") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { tier: "PRO" }, error: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
          }),
        };
      },
    } as any;
    await expect(getActiveSubscriptionStateForUser(supabase, "u1")).rejects.toThrow(
      "Billing lookup unavailable"
    );
  });

  it("treats a missing billing row without error as inactive", async () => {
    vi.resetModules();
    vi.doMock("@/lib/platform/billing-readiness/billing-pilot.repository", () => ({
      getWorkspacePilotStatus: vi.fn().mockResolvedValue({ inCohort: false }),
    }));
    const { getActiveSubscriptionStateForUser } = await import("./subscription-gate");
    const supabase = {
      from: (table: string) => {
        if (table === "tenants") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "t1" }, error: null }),
              }),
            }),
          };
        }
        if (table === "billing_customers") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          };
        }
        if (table === "entitlements") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { tier: "PRO" }, error: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
          }),
        };
      },
    } as any;
    const state = await getActiveSubscriptionStateForUser(supabase, "u1");
    expect(state.hasActiveSubscription).toBe(false);
    expect(state.hasDashboardAccess).toBe(false);
  });
});
