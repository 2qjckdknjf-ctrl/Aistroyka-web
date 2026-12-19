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
    role: "member",
    subscriptionTier: "pro",
    clientProfile: "web",
  }),
  requireTenant: vi.fn(),
  TenantRequiredError: class TenantRequiredError extends Error {},
  TenantForbiddenError: class TenantForbiddenError extends Error {},
}));

vi.mock("@/lib/domain/change-impact/change-impact.service", () => ({
  getChangeImpactPreviewForManager: vi.fn(),
}));

describe("GET manager change-order impact preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 409 for a stale digest", async () => {
    vi.mocked(preview.getChangeImpactPreviewForManager).mockResolvedValue({
      data: null,
      error: "STALE_PREVIEW",
    });
    const res = await GET(
      new Request("https://test/api/v1/projects/p1/change-orders/c1/impact-preview?expected_digest=old"),
      { params: Promise.resolve({ id: "p1", changeOrderId: "c1" }) }
    );
    expect(res.status).toBe(409);
  });

  it("returns manager audience preview", async () => {
    vi.mocked(preview.getChangeImpactPreviewForManager).mockResolvedValue({
      data: { change_order_id: "c1", digest: "abc" } as never,
      error: "",
    });
    const res = await GET(new Request("https://test/api/v1/projects/p1/change-orders/c1/impact-preview"), {
      params: Promise.resolve({ id: "p1", changeOrderId: "c1" }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ audience: "manager" });
  });
});
