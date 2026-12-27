import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TenantContext } from "@/lib/tenant/tenant.types";
import { listContractorDirectory } from "./contractor-directory.service";

const resolveTenantActorLabels = vi.fn();

vi.mock("@/lib/domain/team/tenant-actor-labels", async () => {
  const actual = await vi.importActual<typeof import("@/lib/domain/team/tenant-actor-labels")>(
    "@/lib/domain/team/tenant-actor-labels"
  );
  return {
    ...actual,
    resolveTenantActorLabels: (...args: unknown[]) => resolveTenantActorLabels(...args),
  };
});

const ctx: TenantContext = {
  tenantId: "tenant-1",
  userId: "manager-1",
  role: "admin",
  subscriptionTier: "pro",
  clientProfile: "web",
  traceId: "trace-1",
};

function createSupabaseMock() {
  return {
    from: vi.fn((table: string) => {
      let selected = "";
      const chain = {
        select: (cols: string) => {
          selected = cols;
          return chain;
        },
        eq: () => chain,
        in: () => chain,
        then: (resolve: (value: { data: unknown; error: null }) => unknown) => {
          let data: unknown = [];
          if (table === "project_members" && selected === "user_id") {
            data = [{ user_id: "contractor-1" }, { user_id: "contractor-2" }];
          } else if (table === "project_members") {
            data = [
              { user_id: "contractor-1", project_id: "p1" },
              { user_id: "contractor-2", project_id: "p1" },
            ];
          } else if (table === "tenant_contractor_profiles") {
            data = [
              {
                id: "prof-2",
                tenant_id: "tenant-1",
                user_id: "contractor-2",
                company_name: "North Build",
                specializations: ["electrical"],
                phone: "",
                email: "",
                status: "active",
                notes: "",
                created_at: "2026-01-01T00:00:00Z",
                updated_at: "2026-01-01T00:00:00Z",
              },
            ];
          }
          return Promise.resolve({ data, error: null }).then(resolve);
        },
      };
      return chain;
    }),
  };
}

describe("listContractorDirectory", () => {
  beforeEach(() => {
    resolveTenantActorLabels.mockReset();
    resolveTenantActorLabels.mockResolvedValue({
      "contractor-1": "Alex Builder",
      "contractor-2": "Sam Electric",
    });
  });

  it("matches contractors without a company name by resolved display name", async () => {
    const supabase = createSupabaseMock() as unknown as import("@supabase/supabase-js").SupabaseClient;
    const { data, error } = await listContractorDirectory(supabase, ctx, { q: "Alex Builder" });
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data?.[0]?.user_id).toBe("contractor-1");
    expect(data?.[0]?.user_label).toBe("Alex Builder");
  });
});
