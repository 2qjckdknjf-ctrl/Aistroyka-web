import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const tenantContext = {
  tenantId: "tenant-1",
  userId: "worker-1",
  role: "viewer",
  subscriptionTier: "pro",
  clientProfile: "web",
  traceId: "trace-1",
};

const getTenantContextFromRequest = vi.fn().mockResolvedValue(tenantContext);
const requireTenant = vi.fn();
const createClientFromRequest = vi.fn().mockResolvedValue({ client: "request-bound" });
const canReviewReport = vi.fn().mockReturnValue(false);
const getById = vi.fn();
const listAuditLogsForResource = vi.fn();
const resolveTenantActorLabels = vi.fn();

vi.mock("@/lib/tenant", () => ({
  getTenantContextFromRequest: (...args: unknown[]) => getTenantContextFromRequest(...args),
  requireTenant: (...args: unknown[]) => requireTenant(...args),
  TenantRequiredError: class TenantRequiredError extends Error {},
  TenantForbiddenError: class TenantForbiddenError extends Error {},
}));

vi.mock("@/lib/supabase/server", () => ({
  createClientFromRequest: (...args: unknown[]) => createClientFromRequest(...args),
}));

vi.mock("@/lib/domain/reports/report.policy", () => ({
  canReviewReport: (...args: unknown[]) => canReviewReport(...args),
}));

vi.mock("@/lib/domain/reports/report.repository", () => ({
  getById: (...args: unknown[]) => getById(...args),
}));

vi.mock("@/lib/observability/audit.service", () => ({
  listAuditLogsForResource: (...args: unknown[]) => listAuditLogsForResource(...args),
}));

vi.mock("@/lib/domain/team/tenant-actor-labels", () => ({
  resolveTenantActorLabels: (...args: unknown[]) => resolveTenantActorLabels(...args),
  actorLabelForId: (userId: string | null | undefined, labels: Record<string, string>) => {
    if (!userId) return null;
    return labels[userId] ?? `${userId.slice(0, 8)}…`;
  },
}));

describe("GET /api/v1/reports/:id/approval-history", () => {
  beforeEach(() => {
    getTenantContextFromRequest.mockResolvedValue(tenantContext);
    requireTenant.mockReset();
    canReviewReport.mockReset();
    canReviewReport.mockReturnValue(false);
    getById.mockReset();
    getById.mockResolvedValue({
      id: "r1",
      tenant_id: "tenant-1",
      user_id: "worker-1",
      status: "submitted",
    });
    listAuditLogsForResource.mockReset();
    listAuditLogsForResource.mockResolvedValue([
      {
        action: "report_review",
        user_id: "manager-1",
        created_at: "2026-12-01T00:00:00Z",
        details: { status: "approved" },
      },
    ]);
    resolveTenantActorLabels.mockReset();
    resolveTenantActorLabels.mockResolvedValue({ "manager-1": "Alex Reviewer" });
  });

  it("does not resolve reviewer labels for a non-manager report owner", async () => {
    const res = await GET(new Request("https://test/api/v1/reports/r1/approval-history"), {
      params: Promise.resolve({ id: "r1" }),
    });
    expect(res.status).toBe(200);
    expect(resolveTenantActorLabels).not.toHaveBeenCalled();
    const body = (await res.json()) as { data: { events: Array<Record<string, unknown>> } };
    expect(body.data.events).toHaveLength(1);
    expect(body.data.events[0]?.user_id).toBe("manager-1");
    expect(body.data.events[0]).not.toHaveProperty("user_label");
  });

  it("attaches reviewer labels for managers", async () => {
    canReviewReport.mockReturnValue(true);
    getTenantContextFromRequest.mockResolvedValue({ ...tenantContext, userId: "manager-1", role: "admin" });
    const res = await GET(new Request("https://test/api/v1/reports/r1/approval-history"), {
      params: Promise.resolve({ id: "r1" }),
    });
    expect(res.status).toBe(200);
    expect(resolveTenantActorLabels).toHaveBeenCalled();
    const body = (await res.json()) as { data: { events: Array<Record<string, unknown>> } };
    expect(body.data.events[0]?.user_label).toBe("Alex Reviewer");
  });
});
