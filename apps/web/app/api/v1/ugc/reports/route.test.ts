import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const getSessionUser = vi.fn();
const getTenantForCurrentUser = vi.fn();
const getRoleInTenant = vi.fn();
const createUgcReport = vi.fn();
const listOwnUgcReports = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClientFromRequest: vi.fn(async () => ({})),
  getSessionUser: (...args: unknown[]) => getSessionUser(...args),
  ServiceRoleForbiddenError: class ServiceRoleForbiddenError extends Error {},
}));

vi.mock("@/lib/api/engine", () => ({
  getTenantForCurrentUser: (...args: unknown[]) => getTenantForCurrentUser(...args),
}));

vi.mock("@/lib/auth/tenant", () => ({
  getRoleInTenant: (...args: unknown[]) => getRoleInTenant(...args),
}));

vi.mock("@/lib/ugc/ugc-report.service", () => ({
  createUgcReport: (...args: unknown[]) => createUgcReport(...args),
  listOwnUgcReports: (...args: unknown[]) => listOwnUgcReports(...args),
}));

function post(body: unknown) {
  return new Request("https://test/api/v1/ugc/reports", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/v1/ugc/reports", () => {
  beforeEach(() => {
    getSessionUser.mockReset();
    getTenantForCurrentUser.mockReset();
    getRoleInTenant.mockReset();
    createUgcReport.mockReset();
    listOwnUgcReports.mockReset();
  });

  it("requires a session", async () => {
    getSessionUser.mockResolvedValue(null);
    const res = await POST(post({ kind: "user", targetUserId: "u2", reason: "spam", details: "spam" }));
    expect(res.status).toBe(401);
    expect(createUgcReport).not.toHaveBeenCalled();
  });

  it("rejects an invalid payload before writing", async () => {
    getSessionUser.mockResolvedValue({ id: "user-1" });
    const res = await POST(post({ kind: "user", reason: "spam", details: "spam" }));
    expect(res.status).toBe(400);
    expect(createUgcReport).not.toHaveBeenCalled();
  });

  it("creates a report for the signed-in workspace member", async () => {
    getSessionUser.mockResolvedValue({ id: "user-1" });
    getTenantForCurrentUser.mockResolvedValue("tenant-a");
    getRoleInTenant.mockResolvedValue("member");
    createUgcReport.mockResolvedValue({
      ok: true,
      ticket: { id: "t1", subject: "UGC report: user u2", status: "open", created_at: "now" },
    });
    const res = await POST(post({ kind: "user", targetUserId: "u2", reason: "spam", details: "spam user" }));
    expect(res.status).toBe(201);
    expect(createUgcReport).toHaveBeenCalledWith(
      expect.objectContaining({ reporterUserId: "user-1", tenantId: "tenant-a" }),
    );
  });

  it("rejects a portal stakeholder", async () => {
    getSessionUser.mockResolvedValue({ id: "stakeholder-1" });
    getTenantForCurrentUser.mockResolvedValue("tenant-a");
    getRoleInTenant.mockResolvedValue(null);
    const res = await POST(post({ kind: "user", targetUserId: "u2", reason: "spam", details: "spam user" }));
    expect(res.status).toBe(403);
    expect(createUgcReport).not.toHaveBeenCalled();
  });

  it("lists only the caller reports", async () => {
    getSessionUser.mockResolvedValue({ id: "user-1" });
    listOwnUgcReports.mockResolvedValue({ ok: true, reports: [] });
    const res = await GET(new Request("https://test/api/v1/ugc/reports"));
    expect(res.status).toBe(200);
    expect(listOwnUgcReports).toHaveBeenCalledWith({}, "user-1");
  });
});
