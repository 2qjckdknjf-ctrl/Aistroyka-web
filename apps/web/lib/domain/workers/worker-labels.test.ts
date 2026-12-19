import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { attachUserLabels, resolveTenantScopedUserLabels } from "./worker-labels";

const getAdminClient = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({
  getAdminClient: (...args: unknown[]) => getAdminClient(...args),
}));

function tenantMembersClient(memberIds: string[]): SupabaseClient {
  return {
    from() {
      return {
        select() {
          return {
            eq() {
              return {
                in(_col: string, ids: string[]) {
                  return Promise.resolve({
                    data: ids.filter((id) => memberIds.includes(id)).map((user_id) => ({ user_id })),
                    error: null,
                  });
                },
              };
            },
          };
        },
      };
    },
  } as unknown as SupabaseClient;
}

describe("resolveTenantScopedUserLabels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not resolve users outside the tenant membership set", async () => {
    const getUserById = vi.fn().mockResolvedValue({
      data: { user: { id: "member-1", email: "sam@example.com", user_metadata: { full_name: "Sam" } } },
      error: null,
    });
    getAdminClient.mockReturnValue({ auth: { admin: { getUserById } } });
    const labels = await resolveTenantScopedUserLabels(tenantMembersClient(["member-1"]), "t1", [
      "member-1",
      "outsider-9",
    ]);
    expect(getUserById).toHaveBeenCalledTimes(1);
    expect(getUserById).toHaveBeenCalledWith("member-1");
    expect(labels.get("member-1")).toBe("Sam");
    expect(labels.get("outsider-9")).toBeUndefined();
  });

  it("returns an empty map when the admin client is unavailable", async () => {
    getAdminClient.mockReturnValue(null);
    const labels = await resolveTenantScopedUserLabels(tenantMembersClient(["member-1"]), "t1", ["member-1"]);
    expect(labels.size).toBe(0);
  });
});

describe("attachUserLabels", () => {
  it("keeps a null label when no resolved name exists", () => {
    expect(attachUserLabels([{ user_id: "u1" }], new Map())).toEqual([{ user_id: "u1", label: null }]);
  });
});
