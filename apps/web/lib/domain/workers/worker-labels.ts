import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient } from "@/lib/supabase/admin";
import { actorLabelFromAuthUser } from "@/lib/domain/traceability/traceability-actor-labels";

export async function collectTenantMemberUserIds(
  supabase: SupabaseClient,
  tenantId: string,
  candidateIds: string[]
): Promise<Set<string>> {
  const uniq = [...new Set(candidateIds.filter(Boolean))];
  const allowed = new Set<string>();
  if (uniq.length === 0) return allowed;

  const chunk = 100;
  for (let i = 0; i < uniq.length; i += chunk) {
    const slice = uniq.slice(i, i + chunk);
    const { data } = await supabase
      .from("tenant_members")
      .select("user_id")
      .eq("tenant_id", tenantId)
      .in("user_id", slice);
    for (const row of (data ?? []) as { user_id: string }[]) {
      allowed.add(row.user_id);
    }
  }
  return allowed;
}

export async function resolveTenantScopedUserLabels(
  supabase: SupabaseClient,
  tenantId: string,
  userIds: string[]
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const allowed = await collectTenantMemberUserIds(supabase, tenantId, userIds);
  if (allowed.size === 0) return out;

  const admin = getAdminClient();
  if (!admin) return out;

  const toResolve = [...allowed];
  const chunk = 12;
  for (let i = 0; i < toResolve.length; i += chunk) {
    const slice = toResolve.slice(i, i + chunk);
    const results = await Promise.all(
      slice.map(async (userId) => {
        const { data, error } = await admin.auth.admin.getUserById(userId);
        if (error || !data?.user) return { userId, label: null as string | null };
        return { userId, label: actorLabelFromAuthUser(data.user) };
      })
    );
    for (const { userId, label } of results) {
      if (label) out.set(userId, label);
    }
  }
  return out;
}

export function attachUserLabels<T extends { user_id: string }>(
  rows: T[],
  labels: Map<string, string>
): Array<T & { label: string | null }> {
  return rows.map((row) => ({
    ...row,
    label: labels.get(row.user_id) ?? null,
  }));
}
