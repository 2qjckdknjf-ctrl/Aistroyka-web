/**
 * Deletes the authenticated user's auth account.
 * The caller must pass the session user id only. A body-supplied id is never accepted.
 * Project history that cannot lose its actor is reassigned to a banned tombstone, then the auth user is removed.
 */

export const ACCOUNT_DELETION_TOMBSTONE_EMAIL = "account-deletion-tombstone@aistroyka.invalid";

export type AccountDeletionDeps = {
  userExists(userId: string): Promise<boolean>;
  readTombstone(): Promise<string | null>;
  lookupTombstone(): Promise<string | null>;
  createTombstone(): Promise<string>;
  rememberTombstone(userId: string): Promise<void>;
  prepare(targetUserId: string, tombstoneUserId: string): Promise<void>;
};

export type AccountDeletionResult =
  | { ok: true; alreadyDeleted: boolean }
  | { ok: false; status: 403 | 409 | 503; code: string };

export async function deleteOwnAccount(userId: string, deps: AccountDeletionDeps): Promise<AccountDeletionResult> {
  if (!userId.trim()) {
    return { ok: false, status: 403, code: "account_deletion_forbidden" };
  }

  const exists = await deps.userExists(userId);
  if (!exists) {
    return { ok: true, alreadyDeleted: true };
  }

  const tombstoneUserId = await ensureTombstone(deps);
  if (!tombstoneUserId || tombstoneUserId === userId) {
    return { ok: false, status: 403, code: "account_deletion_forbidden" };
  }

  try {
    await deps.prepare(userId, tombstoneUserId);
  } catch {
    return { ok: false, status: 503, code: "account_deletion_unavailable" };
  }

  const stillThere = await deps.userExists(userId);
  if (stillThere) {
    return { ok: false, status: 409, code: "account_deletion_blocked" };
  }

  return { ok: true, alreadyDeleted: false };
}

async function ensureTombstone(deps: AccountDeletionDeps): Promise<string | null> {
  const stored = await deps.readTombstone();
  if (stored) return stored;

  const existing = await deps.lookupTombstone();
  if (existing) {
    await deps.rememberTombstone(existing);
    return existing;
  }

  try {
    const created = await deps.createTombstone();
    await deps.rememberTombstone(created);
    return created;
  } catch {
    const recovered = await deps.lookupTombstone();
    if (!recovered) return null;
    await deps.rememberTombstone(recovered);
    return recovered;
  }
}
