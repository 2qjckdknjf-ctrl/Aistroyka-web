import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE } from "./route";

const deleteOwnAccount = vi.fn();

vi.mock("@/lib/tenant", () => ({
  getTenantContextFromRequest: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  getAdminClient: vi.fn(),
}));

vi.mock("@/lib/platform/account/delete-own-account", () => ({
  deleteOwnAccount: (...args: unknown[]) => deleteOwnAccount(...args),
}));

vi.mock("@/lib/platform/account/account-deletion.admin", () => ({
  accountDeletionDeps: () => ({ wired: true }),
}));

import { getTenantContextFromRequest } from "@/lib/tenant";
import { getAdminClient } from "@/lib/supabase/admin";

const getTenant = vi.mocked(getTenantContextFromRequest);
const getAdmin = vi.mocked(getAdminClient);

function request(body: unknown) {
  return new Request("https://test/api/v1/account", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("DELETE /api/v1/account", () => {
  beforeEach(() => {
    deleteOwnAccount.mockReset();
    getTenant.mockReset();
    getAdmin.mockReset();
    getAdmin.mockReturnValue({} as ReturnType<typeof getAdminClient>);
    deleteOwnAccount.mockResolvedValue({ ok: true, alreadyDeleted: false });
  });

  it("requires a session", async () => {
    getTenant.mockResolvedValue({
      tenantId: null,
      userId: null,
      role: null,
      subscriptionTier: null,
      clientProfile: "ios_customer",
      traceId: "t",
    });
    const res = await DELETE(request({ confirm: "DELETE", userId: "someone-else" }));
    expect(res.status).toBe(401);
    expect(deleteOwnAccount).not.toHaveBeenCalled();
  });

  it("requires an explicit DELETE confirmation", async () => {
    getTenant.mockResolvedValue({
      tenantId: "tenant-1",
      userId: "session-user",
      role: "worker",
      subscriptionTier: "free",
      clientProfile: "ios_worker",
      traceId: "t",
    });
    const res = await DELETE(request({ confirm: "yes", userId: "someone-else" }));
    expect(res.status).toBe(400);
    expect(deleteOwnAccount).not.toHaveBeenCalled();
  });

  it("deletes only the session user and ignores a body user id", async () => {
    getTenant.mockResolvedValue({
      tenantId: null,
      userId: "session-user",
      role: null,
      subscriptionTier: null,
      clientProfile: "ios_manager",
      traceId: "t",
    });
    const res = await DELETE(request({ confirm: "DELETE", userId: "someone-else" }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ data: { deleted: true } });
    expect(deleteOwnAccount).toHaveBeenCalledWith("session-user", { wired: true });
  });

  it("returns 503 when the service role client is missing", async () => {
    getTenant.mockResolvedValue({
      tenantId: null,
      userId: "session-user",
      role: null,
      subscriptionTier: null,
      clientProfile: "ios_customer",
      traceId: "t",
    });
    getAdmin.mockReturnValue(null);
    const res = await DELETE(request({ confirm: "DELETE" }));
    expect(res.status).toBe(503);
    expect(deleteOwnAccount).not.toHaveBeenCalled();
  });
});
