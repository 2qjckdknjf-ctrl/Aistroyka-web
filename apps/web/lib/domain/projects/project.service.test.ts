import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TenantContext } from "@/lib/tenant/tenant.types";
import { createProject } from "./project.service";

vi.mock("@/lib/platform/subscription/subscription.service", () => ({
  getLimitsForTenant: vi.fn().mockResolvedValue({ max_projects: 10 }),
}));

vi.mock("./project.repository", () => ({
  countByTenant: vi.fn().mockResolvedValue(0),
  create: vi.fn(),
  rename: vi.fn().mockResolvedValue(true),
}));

const repo = await import("./project.repository");
const supabase = {} as SupabaseClient;
const ctx: TenantContext = {
  tenantId: "t1",
  userId: "u1",
  role: "member",
  subscriptionTier: "pro",
  clientProfile: "web",
  traceId: "trace-1",
};

describe("createProject setup persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(repo.countByTenant).mockResolvedValue(0);
    vi.mocked(repo.rename).mockResolvedValue(true);
  });

  it("returns setup_persisted when dedicated columns are written", async () => {
    vi.mocked(repo.create).mockResolvedValue({
      project: { id: "p1", name: "Villa", tenant_id: "t1" },
      setupPersisted: true,
    });
    const result = await createProject(supabase, ctx, "Villa", {
      address: "Marina",
      client_label: "Owner",
      notes: "Kickoff",
    });
    expect(result).toEqual({ id: "p1", setup_persisted: true });
    expect(repo.rename).not.toHaveBeenCalled();
  });

  it("folds address and client into the title when setup columns are unavailable", async () => {
    vi.mocked(repo.create).mockResolvedValue({
      project: { id: "p1", name: "Villa", tenant_id: "t1" },
      setupPersisted: false,
    });
    const result = await createProject(supabase, ctx, "Villa", {
      address: "Marina",
      client_label: "Owner",
      notes: "Kickoff",
    });
    expect(result).toEqual({ id: "p1", setup_persisted: false });
    expect(repo.rename).toHaveBeenCalledWith(supabase, "p1", "t1", "Villa · Marina · Owner");
  });

  it("rejects viewers", async () => {
    const result = await createProject(supabase, { ...ctx, role: "viewer" }, "Villa");
    expect(result).toEqual({
      error: "Insufficient rights: only member and above can create projects",
    });
  });
});
