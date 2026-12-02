import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import * as changeOrders from "@/lib/domain/change-orders/change-orders.service";

vi.mock("@/lib/supabase/server", () => ({
  createClientFromRequest: vi.fn().mockResolvedValue({}),
}));

vi.mock("@/lib/tenant", () => ({
  getTenantContextFromRequest: vi.fn().mockResolvedValue({
    tenantId: "t1",
    userId: "u1",
    role: "member",
    subscriptionTier: "free",
    clientProfile: "web",
    traceId: "trace1",
  }),
  requireTenant: vi.fn(),
  TenantRequiredError: class TenantRequiredError extends Error {},
  TenantForbiddenError: class TenantForbiddenError extends Error {},
}));

vi.mock("@/lib/domain/change-orders/change-orders.service", () => ({
  getChangeOrderDetailForPortal: vi.fn(),
}));

describe("GET /api/v1/portal/projects/:id/change-orders/:changeOrderId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("T14: returns 500 when payload contains forbidden finance keys", async () => {
    vi.mocked(changeOrders.getChangeOrderDetailForPortal).mockResolvedValue({
      data: {
        id: "c1",
        title: "Extra work",
        internal_cost_item_id: "int-1",
      } as never,
      error: "",
    });

    const res = await GET(
      new Request("https://test/api/v1/portal/projects/p1/change-orders/c1"),
      { params: Promise.resolve({ id: "p1", changeOrderId: "c1" }) }
    );

    expect(res.status).toBe(500);
  });

  it("T14: returns stakeholder audience for safe public detail", async () => {
    vi.mocked(changeOrders.getChangeOrderDetailForPortal).mockResolvedValue({
      data: {
        id: "c1",
        kind: "scope",
        status: "proposed",
        title: "Extra work",
        description: null,
        schedule_impact_level: "none",
        schedule_impact_summary: null,
        schedule_delta_days: null,
        customer_amount_delta: 500,
        currency: "AED",
        has_linked_discussion: false,
        has_linked_document: false,
        has_linked_request: false,
        has_linked_milestone: false,
        implemented_at: null,
        created_at: "a",
        updated_at: "b",
        events: [],
      },
      error: "",
    });

    const res = await GET(
      new Request("https://test/api/v1/portal/projects/p1/change-orders/c1"),
      { params: Promise.resolve({ id: "p1", changeOrderId: "c1" }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.audience).toBe("stakeholder");
    expect(json.data.customer_amount_delta).toBe(500);
    expect(json.data.internal_cost_item_id).toBeUndefined();
  });
});
