import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TenantContext } from "@/lib/tenant/tenant.types";

vi.mock("@/lib/domain/change-orders/change-orders.repository", () => ({
  getById: vi.fn(),
}));
vi.mock("@/lib/domain/change-orders/change-orders.policy", () => ({
  canManageChangeOrders: vi.fn(),
  canReadChangeOrders: vi.fn(),
}));
vi.mock("@/lib/domain/documents/document.repository", () => ({
  getById: vi.fn(),
}));
vi.mock("@/lib/domain/milestones/milestone.repository", () => ({
  getById: vi.fn(),
}));

import { getById as getChangeOrder } from "@/lib/domain/change-orders/change-orders.repository";
import { canManageChangeOrders, canReadChangeOrders } from "@/lib/domain/change-orders/change-orders.policy";
import { getById as getDocument } from "@/lib/domain/documents/document.repository";
import {
  getChangeImpactPreviewForManager,
  getChangeImpactPreviewForPortal,
} from "./change-impact.service";

const ctx = {
  tenantId: "t1",
  userId: "u1",
  role: "member",
  subscriptionTier: "pro",
  clientProfile: "web",
} as TenantContext;

const row = {
  id: "co1",
  tenant_id: "t1",
  project_id: "p1",
  status: "proposed",
  title: "Partition relocation",
  description: "Move wall",
  updated_at: "2026-12-19T00:00:00.000Z",
  currency: "RUB",
  schedule_delta_days: 5,
  budget_delta_amount: 90000,
  customer_amount_delta: 120000,
  linked_document_id: "doc1",
  linked_milestone_id: null,
};

describe("change impact preview service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getChangeOrder).mockResolvedValue(row as never);
    vi.mocked(getDocument).mockResolvedValue({ id: "doc1" } as never);
  });

  it("manager preview includes internal cost; portal preview does not", async () => {
    vi.mocked(canManageChangeOrders).mockResolvedValue(true);
    vi.mocked(canReadChangeOrders).mockResolvedValue(true);
    const mgr = await getChangeImpactPreviewForManager({} as never, ctx, "p1", "co1");
    expect(mgr.error).toBe("");
    expect(mgr.data?.recorded_internal_cost).toMatchObject({ status: "known", value: 90000 });

    const portal = await getChangeImpactPreviewForPortal({} as never, ctx, "p1", "co1");
    const json = JSON.stringify(portal.data);
    expect(portal.error).toBe("");
    expect(json).not.toContain("internal_cost");
    expect(json).not.toContain("90000");
    expect(json).toContain("120000");
  });

  it("stale digest returns STALE_PREVIEW", async () => {
    vi.mocked(canManageChangeOrders).mockResolvedValue(true);
    const r = await getChangeImpactPreviewForManager({} as never, ctx, "p1", "co1", {
      expectedDigest: "deadbeef",
    });
    expect(r.error).toBe("STALE_PREVIEW");
    expect(r.data).toBeNull();
  });

  it("revoked linked document invalidates manager preview", async () => {
    vi.mocked(canManageChangeOrders).mockResolvedValue(true);
    vi.mocked(getDocument).mockResolvedValue(null);
    const r = await getChangeImpactPreviewForManager({} as never, ctx, "p1", "co1");
    expect(r.data?.source_revoked).toBe(true);
    expect(r.data?.calculated_delay_days.status).toBe("unknown");
  });

  it("portal hides draft change orders", async () => {
    vi.mocked(canReadChangeOrders).mockResolvedValue(true);
    vi.mocked(getChangeOrder).mockResolvedValue({ ...row, status: "draft" } as never);
    const r = await getChangeImpactPreviewForPortal({} as never, ctx, "p1", "co1");
    expect(r.error).toBe("Not found");
  });
});
