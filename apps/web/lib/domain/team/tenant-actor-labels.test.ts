import { describe, expect, it, vi } from "vitest";
import { actorDisplayLabel } from "./tenant-actor-label";
import {
  actorLabelForId,
  collectTenantScopedUserIds,
  resolveTenantActorLabels,
  withActorLabel,
} from "./tenant-actor-labels";

vi.mock("@/lib/supabase/admin", () => ({
  getAdminClient: vi.fn(),
}));

describe("actorDisplayLabel", () => {
  it("prefers a resolved label", () => {
    expect(actorDisplayLabel("abcdef12-3456", "Alex Builder")).toBe("Alex Builder");
  });

  it("falls back to a truncated id", () => {
    expect(actorDisplayLabel("abcdef12-3456", null)).toBe("abcdef12…");
  });
});

describe("collectTenantScopedUserIds", () => {
  it("returns empty for empty candidates", async () => {
    const supabase = { from: vi.fn() } as unknown as import("@supabase/supabase-js").SupabaseClient;
    const allowed = await collectTenantScopedUserIds(supabase, "t1", []);
    expect(allowed.size).toBe(0);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("keeps only tenant owner and current members", async () => {
    const supabase = {
      from: vi.fn((table: string) => {
        if (table === "tenants") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { user_id: "owner-1" } }),
          };
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [{ user_id: "member-1" }] }),
        };
      }),
    } as unknown as import("@supabase/supabase-js").SupabaseClient;

    const allowed = await collectTenantScopedUserIds(supabase, "t1", [
      "owner-1",
      "member-1",
      "outsider-1",
    ]);
    expect([...allowed].sort()).toEqual(["member-1", "owner-1"]);
  });
});

describe("resolveTenantActorLabels", () => {
  it("does not resolve labels for users outside the tenant", async () => {
    const { getAdminClient } = await import("@/lib/supabase/admin");
    const getUserById = vi.fn();
    vi.mocked(getAdminClient).mockReturnValue({
      auth: { admin: { getUserById } },
    } as never);

    const supabase = {
      from: vi.fn((table: string) => {
        if (table === "tenants") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { user_id: "owner-1" } }),
          };
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({ data: [{ user_id: "member-1" }] }),
        };
      }),
    } as unknown as import("@supabase/supabase-js").SupabaseClient;

    getUserById.mockResolvedValue({
      data: { user: { email: "alex@example.com", user_metadata: { full_name: "Alex Builder" } } },
      error: null,
    });

    const labels = await resolveTenantActorLabels(supabase, "t1", ["member-1", "outsider-1"]);
    expect(labels["member-1"]).toBe("Alex Builder");
    expect(labels["outsider-1"]).toBeUndefined();
    expect(getUserById).toHaveBeenCalledTimes(1);
    expect(getUserById).toHaveBeenCalledWith("member-1");
  });
});

describe("withActorLabel", () => {
  it("attaches a truncated fallback when no label exists", () => {
    expect(withActorLabel({ user_id: "abcdef12-3456" }, {}).user_label).toBe("abcdef12…");
  });
});

describe("actorLabelForId", () => {
  it("returns null for missing ids", () => {
    expect(actorLabelForId(null, {})).toBeNull();
  });
});
