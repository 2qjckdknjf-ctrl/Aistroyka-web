import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import * as preview from "@/lib/domain/change-impact/change-impact.service";

vi.mock("@/lib/supabase/server", () => ({
  createClientFromRequest: vi.fn().mockResolvedValue({}),
}));

vi.mock("@/lib/tenant", () => ({
  getTenantContextFromRequest: vi.fn().mockResolvedValue({
    tenantId: "t1",
    userId: "u1",
    role: "stakeholder",
    subscriptionTier: "free",
    clientProfile: "web",
  }),
  requireTenant: vi.fn(),
  TenantRequiredError: class TenantRequiredError extends Error {},
  TenantForbiddenError: class TenantForbiddenError extends Error {},
}));

vi.mock("@/lib/domain/change-impact/change-impact.service", () => ({
  getChangeImpactPreviewForPortal: vi.fn(),
}));

describe("GET portal change-order impact preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("T14: blocks a payload that contains internal cost keys", async () => {
    vi.mocked(preview.getChangeImpactPreviewForPortal).mockResolvedValue({
      data: {
        change_order_id: "c1",
        calculated_internal_cost: { status: "known", value: 1 },
      } as never,
      error: "",
    });
    const res = await GET(
      new Request("https://test/api/v1/portal/projects/p1/change-orders/c1/impact-preview"),
      { params: Promise.resolve({ id: "p1", changeOrderId: "c1" }) }
    );
    expect(res.status).toBe(500);
  });

  it("returns stakeholder audience for a commercial preview", async () => {
    vi.mocked(preview.getChangeImpactPreviewForPortal).mockResolvedValue({
      data: {
        change_order_id: "c1",
        revision: "t",
        digest: "abc",
        fixture_id: null,
        advisory: true,
        source_revoked: false,
        recorded_schedule_delta_days: { status: "unknown", reason: "schedule_delta_unspecified" },
        recorded_customer_amount: { status: "known", value: 500, unit: "AED", source: "change_order.customer_amount_delta" },
        calculated_delay_days: { status: "unknown", reason: "no_dependency_graph" },
        calculated_customer_price: { status: "unknown", reason: "no_dependency_graph" },
        currency: "AED",
        calendar: "project_day",
        consequences: [],
        notes: [],
      },
      error: "",
    });
    const res = await GET(
      new Request("https://test/api/v1/portal/projects/p1/change-orders/c1/impact-preview"),
      { params: Promise.resolve({ id: "p1", changeOrderId: "c1" }) }
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.audience).toBe("stakeholder");
    expect(JSON.stringify(json)).not.toContain("internal_cost");
  });
});
