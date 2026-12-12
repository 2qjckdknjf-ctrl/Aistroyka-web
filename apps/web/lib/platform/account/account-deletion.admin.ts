import type { AccountDeletionDeps } from "./delete-own-account";
import { ACCOUNT_DELETION_TOMBSTONE_EMAIL } from "./delete-own-account";

type AdminError = { message: string; status?: number } | null;

type TombstoneQuery = {
  select: (columns: string) => {
    limit: (count: number) => PromiseLike<{ data: { user_id: string }[] | null; error: AdminError }>;
  };
  insert: (row: { singleton: number; user_id: string }) => PromiseLike<{ error: AdminError }>;
};

/**
 * Minimal admin surface used to delete one account.
 * Structural on purpose so route tests can pass a fake without the Supabase client.
 */
export type AccountDeletionAdmin = {
  from: (table: "account_deletion_tombstones") => TombstoneQuery;
  rpc: (
    fn: "lookup_account_deletion_tombstone" | "prepare_account_deletion",
    args?: Record<string, unknown>
  ) => PromiseLike<{ data: unknown; error: AdminError }>;
  auth: {
    admin: {
      getUserById: (id: string) => PromiseLike<{ data: { user: { id: string } | null }; error: AdminError }>;
      createUser: (attrs: {
        email: string;
        email_confirm: boolean;
        ban_duration: string;
      }) => PromiseLike<{ data: { user: { id: string } | null }; error: AdminError }>;
    };
  };
};

export function accountDeletionDeps(admin: AccountDeletionAdmin): AccountDeletionDeps {
  return {
    async userExists(userId) {
      const { data, error } = await admin.auth.admin.getUserById(userId);
      if (error) {
        if (error.status === 404 || /not found/i.test(error.message)) return false;
        throw new Error("account_lookup_failed");
      }
      return Boolean(data.user?.id);
    },
    async readTombstone() {
      const { data, error } = await admin.from("account_deletion_tombstones").select("user_id").limit(1);
      if (error) throw new Error("tombstone_read_failed");
      const id = data?.[0]?.user_id;
      return typeof id === "string" && id ? id : null;
    },
    async lookupTombstone() {
      const { data, error } = await admin.rpc("lookup_account_deletion_tombstone");
      if (error) throw new Error("tombstone_lookup_failed");
      return typeof data === "string" && data ? data : null;
    },
    async createTombstone() {
      const { data, error } = await admin.auth.admin.createUser({
        email: ACCOUNT_DELETION_TOMBSTONE_EMAIL,
        email_confirm: true,
        ban_duration: "876000h",
      });
      if (error || !data.user?.id) throw new Error("tombstone_create_failed");
      return data.user.id;
    },
    async rememberTombstone(userId) {
      const { error } = await admin.from("account_deletion_tombstones").insert({ singleton: 1, user_id: userId });
      if (error && !/duplicate|already exists/i.test(error.message)) {
        throw new Error("tombstone_store_failed");
      }
    },
    async prepare(targetUserId, tombstoneUserId) {
      const { error } = await admin.rpc("prepare_account_deletion", {
        target_user: targetUserId,
        tombstone_user: tombstoneUserId,
      });
      if (error) throw new Error("account_prepare_failed");
    },
  };
}
