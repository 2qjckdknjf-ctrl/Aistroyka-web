import { beforeEach, describe, expect, it, vi } from "vitest";
import { emailsByUserId } from "./tenant-member-emails";
import { tenantMemberDisplayLabel } from "./tenant-member-label";

const getUserById = vi.fn();
const getAdminClient = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({
  getAdminClient: () => getAdminClient(),
}));

describe("tenantMemberDisplayLabel", () => {
  it("prefers a usable email", () => {
    expect(
      tenantMemberDisplayLabel({ email: "  owner@example.com  ", user_id: "aaaaaaaa-bbbb" })
    ).toBe("owner@example.com");
  });

  it("falls back to a truncated user id", () => {
    expect(tenantMemberDisplayLabel({ email: null, user_id: "abcdefgh-ijkl" })).toBe("abcdefgh…");
    expect(tenantMemberDisplayLabel({ email: "not-an-email", user_id: "abcdefgh-ijkl" })).toBe(
      "abcdefgh…"
    );
  });
});

describe("emailsByUserId", () => {
  beforeEach(() => {
    getUserById.mockReset();
    getAdminClient.mockReset();
  });

  it("returns an empty map when the admin client is unavailable", async () => {
    getAdminClient.mockReturnValue(null);
    await expect(emailsByUserId(["user-1"])).resolves.toEqual({});
    expect(getUserById).not.toHaveBeenCalled();
  });

  it("resolves emails only for the provided member ids", async () => {
    getAdminClient.mockReturnValue({ auth: { admin: { getUserById } } });
    getUserById.mockImplementation(async (id: string) => {
      if (id === "member-1") {
        return { data: { user: { email: "member@example.com" } } };
      }
      return { data: { user: { email: "other@example.com" } } };
    });

    await expect(emailsByUserId(["member-1", "member-1", "  "])).resolves.toEqual({
      "member-1": "member@example.com",
    });
    expect(getUserById).toHaveBeenCalledTimes(1);
    expect(getUserById).toHaveBeenCalledWith("member-1");
  });
});
