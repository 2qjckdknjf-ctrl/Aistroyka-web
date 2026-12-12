import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  createClientFromRequest: vi.fn(),
  createClient: vi.fn(),
  getSessionUser: vi.fn(),
  getAdminClient: vi.fn(),
  getActiveSubscriptionStateForUser: vi.fn(),
}));

vi.mock("@/lib/supabase/server", async (original) => ({
  ...(await original<typeof import("@/lib/supabase/server")>()),
  createClientFromRequest: (...args: unknown[]) => fake.createClientFromRequest(...args),
  createClient: (...args: unknown[]) => fake.createClient(...args),
  getSessionUser: (...args: unknown[]) => fake.getSessionUser(...args),
}));

vi.mock("@/lib/supabase/admin", () => ({
  getAdminClient: () => fake.getAdminClient(),
}));

vi.mock("@/lib/platform/billing/subscription-gate", () => ({
  getActiveSubscriptionStateForUser: (...args: unknown[]) =>
    fake.getActiveSubscriptionStateForUser(...args),
}));

import { GET } from "./route";
import { ServiceRoleForbiddenError } from "@/lib/supabase/server";

const paidState = {
  tenantId: "tenant-1",
  hasActiveSubscription: true,
  inBillingPilotCohort: false,
  hasDashboardAccess: true,
  billingStatus: "active",
  tier: "PRO",
};

beforeEach(() => {
  vi.clearAllMocks();
  fake.createClientFromRequest.mockResolvedValue({ client: "request-bound" });
  fake.createClient.mockResolvedValue({ client: "cookie-only" });
  fake.getAdminClient.mockReturnValue({ admin: true });
  fake.getSessionUser.mockResolvedValue({ id: "user-1", email: "a@b.com" });
  fake.getActiveSubscriptionStateForUser.mockResolvedValue(paidState);
});

describe("GET /api/v1/billing/access-status", () => {
  it("authenticates Bearer sessions with createClientFromRequest", async () => {
    const request = new Request("https://test/api/v1/billing/access-status?locale=en", {
      headers: { Authorization: "Bearer user.jwt" },
    });
    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(fake.createClientFromRequest).toHaveBeenCalledWith(request);
    expect(fake.createClient).not.toHaveBeenCalled();
    expect(fake.getSessionUser).toHaveBeenCalledWith({ client: "request-bound" });
    expect(fake.getActiveSubscriptionStateForUser).toHaveBeenCalledWith({ admin: true }, "user-1");
    await expect(response.json()).resolves.toMatchObject({
      allowed: true,
      reason: "paid_subscription",
      tenantId: "tenant-1",
    });
  });

  it("still denies a signed-in user with no organization", async () => {
    fake.getActiveSubscriptionStateForUser.mockResolvedValue({
      tenantId: null,
      hasActiveSubscription: false,
      inBillingPilotCohort: false,
      hasDashboardAccess: false,
      billingStatus: null,
      tier: null,
    });
    const response = await GET(
      new Request("https://test/api/v1/billing/access-status?locale=en", {
        headers: { Authorization: "Bearer user.jwt" },
      })
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.allowed).toBe(false);
    expect(body.reason).toBe("plan_required");
  });

  it("returns 401 when the bound client has no user", async () => {
    fake.getSessionUser.mockResolvedValue(null);
    const response = await GET(new Request("https://test/api/v1/billing/access-status"));
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" });
    expect(fake.getActiveSubscriptionStateForUser).not.toHaveBeenCalled();
  });

  it("returns 403 for a service-role token", async () => {
    fake.createClientFromRequest.mockRejectedValueOnce(new ServiceRoleForbiddenError());
    const response = await GET(new Request("https://test/api/v1/billing/access-status"));
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "forbidden" });
    expect(fake.getSessionUser).not.toHaveBeenCalled();
  });

  it("does not treat an unexpected client failure as forbidden", async () => {
    const failure = new Error("Synthetic client failure");
    fake.createClientFromRequest.mockRejectedValueOnce(failure);
    await expect(GET(new Request("https://test/api/v1/billing/access-status"))).rejects.toBe(failure);
    expect(fake.getSessionUser).not.toHaveBeenCalled();
  });
});
