/**
 * Tenant-admin member labels. Resolve emails only for ids already listed as
 * current tenant members; never look up arbitrary user ids.
 */

import { getAdminClient } from "@/lib/supabase/admin";

export async function emailsByUserId(userIds: string[]): Promise<Record<string, string>> {
  const admin = getAdminClient();
  if (!admin) return {};
  const unique = [...new Set(userIds.filter((id) => id.trim().length > 0))];
  const out: Record<string, string> = {};
  await Promise.all(
    unique.map(async (id) => {
      const { data } = await admin.auth.admin.getUserById(id);
      const email = data.user?.email?.trim();
      if (email && email.includes("@")) out[id] = email;
    })
  );
  return out;
}
