import { beforeEach, describe, expect, it, vi } from "vitest";

const getTenantContextFromRequest = vi.fn();
const createAcceptanceRecord = vi.fn();
const listAcceptanceRecords = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClientFromRequest: vi.fn(async () => ({})),
}));
vi.mock("@/lib/tenant", () => {
  class TenantRequiredError extends Error {}
  class TenantForbiddenError extends Error {}
  return {
    getTenantContextFromRequest: (...a: unknown[]) => getTenantContextFromRequest(...a),
    requireTenant: (ctx: { tenantId?: string }) => {
      if (!ctx.tenantId) throw new TenantRequiredError("Tenant required");
    },
    TenantRequiredError,
    TenantForbiddenError,
  };
});
vi.mock("@/lib/domain/acceptance-records/acceptance-records.service", async () => {
  const actual = await vi.importActual<typeof import("@/lib/domain/acceptance-records/acceptance-records.service")>(
    "@/lib/domain/acceptance-records/acceptance-records.service"
  );
  return {
    ...actual,
    createAcceptanceRecord: (...a: unknown[]) => createAcceptanceRecord(...a),
    listAcceptanceRecords: (...a: unknown[]) => listAcceptanceRecords(...a),
  };
});

import { GET, POST } from "./route";

const params = { params: Promise.resolve({ id: "p1" }) };
const post = (body: unknown) =>
  new Request("http://x/api/v1/projects/p1/acceptance-records", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("acceptance-records route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getTenantContextFromRequest.mockResolvedValue({ tenantId: "t1", userId: "u1", role: "member" });
  });

  it("401 without tenant", async () => {
    getTenantContextFromRequest.mockResolvedValue({ tenantId: "" });
    const res = await POST(post({}), params);
    expect(res.status).toBe(401);
  });

  it("400 on invalid JSON", async () => {
    const res = await POST(post("{nope"), params);
    expect(res.status).toBe(400);
  });

  it("maps validation error to 400, rights to 403, created to 201", async () => {
    createAcceptanceRecord.mockResolvedValueOnce({ data: null, error: "reason required" });
    expect((await POST(post({ kind: "front_loss" }), params)).status).toBe(400);
    createAcceptanceRecord.mockResolvedValueOnce({ data: null, error: "Portal access not allowed" });
    expect((await POST(post({ kind: "front_loss" }), params)).status).toBe(403);
    createAcceptanceRecord.mockResolvedValueOnce({ data: { id: "r1" }, error: "" });
    const ok = await POST(post({ kind: "front_loss" }), params);
    expect(ok.status).toBe(201);
    expect(await ok.json()).toEqual({ data: { id: "r1" } });
  });

  it("GET rejects invalid kind filter and lists otherwise", async () => {
    const bad = await GET(new Request("http://x/api/v1/projects/p1/acceptance-records?kind=zzz"), params);
    expect(bad.status).toBe(400);
    listAcceptanceRecords.mockResolvedValueOnce({ data: [], error: "SCHEMA_UNAVAILABLE" });
    expect((await GET(new Request("http://x/api/v1/projects/p1/acceptance-records"), params)).status).toBe(503);
    listAcceptanceRecords.mockResolvedValueOnce({ data: [{ id: "r1" }], error: "" });
    const ok = await GET(new Request("http://x/api/v1/projects/p1/acceptance-records?kind=zone_handover"), params);
    expect(ok.status).toBe(200);
    expect(listAcceptanceRecords).toHaveBeenCalledWith(expect.anything(), expect.anything(), "p1", {
      kind: "zone_handover",
    });
  });
});
