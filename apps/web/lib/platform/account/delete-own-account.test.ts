import { describe, expect, it, vi } from "vitest";
import { deleteOwnAccount, type AccountDeletionDeps } from "./delete-own-account";

function deps(partial: Partial<AccountDeletionDeps> = {}): AccountDeletionDeps {
  return {
    userExists: vi.fn().mockResolvedValue(true),
    readTombstone: vi.fn().mockResolvedValue("tombstone-1"),
    lookupTombstone: vi.fn().mockResolvedValue(null),
    createTombstone: vi.fn().mockResolvedValue("tombstone-1"),
    rememberTombstone: vi.fn().mockResolvedValue(undefined),
    prepare: vi.fn().mockResolvedValue(undefined),
    ...partial,
  };
}

describe("deleteOwnAccount", () => {
  it("returns success without prepare when the auth user is already gone", async () => {
    const d = deps({
      userExists: vi.fn().mockResolvedValue(false),
    });
    await expect(deleteOwnAccount("user-1", d)).resolves.toEqual({ ok: true, alreadyDeleted: true });
    expect(d.prepare).not.toHaveBeenCalled();
  });

  it("prepares deletion only for the supplied session user", async () => {
    const userExists = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const d = deps({ userExists });
    await expect(deleteOwnAccount("session-user", d)).resolves.toEqual({ ok: true, alreadyDeleted: false });
    expect(d.prepare).toHaveBeenCalledWith("session-user", "tombstone-1");
  });

  it("refuses to delete the tombstone account", async () => {
    const d = deps({ readTombstone: vi.fn().mockResolvedValue("user-1") });
    await expect(deleteOwnAccount("user-1", d)).resolves.toEqual({
      ok: false,
      status: 403,
      code: "account_deletion_forbidden",
    });
    expect(d.prepare).not.toHaveBeenCalled();
  });

  it("does not report success when the auth user still exists after prepare", async () => {
    const d = deps();
    await expect(deleteOwnAccount("user-1", d)).resolves.toEqual({
      ok: false,
      status: 409,
      code: "account_deletion_blocked",
    });
  });

  it("returns unavailable when prepare fails", async () => {
    const d = deps({
      prepare: vi.fn().mockRejectedValue(new Error("function missing")),
    });
    await expect(deleteOwnAccount("user-1", d)).resolves.toEqual({
      ok: false,
      status: 503,
      code: "account_deletion_unavailable",
    });
  });
});
