import { describe, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("@/lib/tenant", () => ({
  getTenantContextFromRequest: vi.fn().mockResolvedValue({
    tenantId: "tenant-1",
    userId: "manager-1",
    role: "member",
    subscriptionTier: "free",
    clientProfile: "web",
    traceId: "trace-1",
  }),
  requireTenant: vi.fn(),
  TenantRequiredError: class TenantRequiredError extends Error {
    constructor(m: string) {
      super(m);
      this.name = "TenantRequiredError";
    }
  },
}));

vi.mock("@/lib/domain/team/tenant-actor-labels", () => ({
  resolveTenantActorLabels: vi.fn().mockResolvedValue({ "abcdef12-3456": "Alex Builder" }),
  actorLabelForId: (userId: string, labels: Record<string, string>) =>
    labels[userId] ?? `${userId.slice(0, 8)}…`,
}));

function thenableCount(count: number) {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  chain.eq = vi.fn(self);
  chain.in = vi.fn(self);
  chain.lt = vi.fn(self);
  chain.limit = vi.fn(self);
  chain.then = (resolve: (value: { data: unknown[]; count: number; error: null }) => void) =>
    Promise.resolve({ data: [], count, error: null }).then(resolve);
  return chain;
}

vi.mock("@/lib/supabase/server", () => {
  const supabase = {
    from: vi.fn((table: string) => {
      if (table === "worker_reports") {
        return {
          select: vi.fn().mockReturnValue(thenableCount(2)),
        };
      }
      if (table === "project_members") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnThis(),
            limit: vi.fn().mockResolvedValue({ data: [], error: null }),
          }),
        };
      }
      return {
        select: vi.fn().mockReturnValue(thenableCount(0)),
      };
    }),
  };
  return {
    createClient: vi.fn().mockResolvedValue(supabase),
  };
});

describe("GET /api/v1/workers/:userId/summary", () => {
  it("returns 401 when tenant context is absent", async () => {
    const { getTenantContextFromRequest, requireTenant, TenantRequiredError } = await import("@/lib/tenant");
    vi.mocked(getTenantContextFromRequest).mockResolvedValueOnce({
      tenantId: null,
      userId: null,
      role: null,
      subscriptionTier: null,
      clientProfile: "web",
      traceId: "t",
    });
    vi.mocked(requireTenant).mockImplementationOnce(() => {
      throw new TenantRequiredError("missing");
    });
    const res = await GET(new Request("https://test/api/v1/workers/abcdef12-3456/summary"), {
      params: Promise.resolve({ userId: "abcdef12-3456" }),
    });
    expect(res.status).toBe(401);
  });

  it("includes a tenant-scoped user_label", async () => {
    const res = await GET(new Request("https://test/api/v1/workers/abcdef12-3456/summary"), {
      params: Promise.resolve({ userId: "abcdef12-3456" }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: Record<string, unknown> };
    expect(body.data.user_label).toBe("Alex Builder");
    expect(body.data.reports_count).toBe(2);
  });
});
