import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const tenantContext = {
  tenantId: "tenant-1",
  userId: "manager-1",
  role: "admin",
  subscriptionTier: "pro",
  clientProfile: "web",
  traceId: "trace-1",
};

const getTenantContextFromRequest = vi.fn().mockResolvedValue(tenantContext);
const requireTenant = vi.fn();
const createClientFromRequest = vi.fn().mockResolvedValue({ client: "request-bound" });
const createProject = vi.fn();

vi.mock("@/lib/tenant", () => ({
  getTenantContextFromRequest: (...args: unknown[]) => getTenantContextFromRequest(...args),
  requireTenant: (...args: unknown[]) => requireTenant(...args),
  TenantRequiredError: class TenantRequiredError extends Error {},
}));

vi.mock("@/lib/supabase/server", () => ({
  createClientFromRequest: (...args: unknown[]) => createClientFromRequest(...args),
}));

vi.mock("@/lib/domain/projects/project.service", () => ({
  listProjects: vi.fn(),
  createProject: (...args: unknown[]) => createProject(...args),
}));

describe("POST /api/projects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getTenantContextFromRequest.mockResolvedValue(tenantContext);
    createProject.mockResolvedValue({ id: "p1", setup_persisted: true });
  });

  it("accepts name-only payloads from existing clients", async () => {
    const res = await POST(
      new Request("https://test/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Villa" }),
      })
    );
    expect(res.status).toBe(200);
    expect(createProject).toHaveBeenCalledWith(
      { client: "request-bound" },
      tenantContext,
      "Villa",
      { address: undefined, client_label: undefined, notes: undefined }
    );
    await expect(res.json()).resolves.toMatchObject({ success: true, data: { id: "p1" } });
  });

  it("forwards optional setup fields", async () => {
    const res = await POST(
      new Request("https://test/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Villa",
          address: "Marina",
          client_label: "Owner",
          notes: "Kickoff",
        }),
      })
    );
    expect(res.status).toBe(200);
    expect(createProject).toHaveBeenCalledWith(
      { client: "request-bound" },
      tenantContext,
      "Villa",
      { address: "Marina", client_label: "Owner", notes: "Kickoff" }
    );
  });
});
