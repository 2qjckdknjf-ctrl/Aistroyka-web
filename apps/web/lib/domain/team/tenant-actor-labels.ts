import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient } from "@/lib/supabase/admin";
import { actorLabelFromAuthUser } from "@/lib/domain/traceability/traceability-actor-labels";
import { actorDisplayLabel } from "./tenant-actor-label";

export { actorDisplayLabel };

export async function collectTenantScopedUserIds(
  supabase: SupabaseClient,
  tenantId: string,
  candidateIds: string[]
): Promise<Set<string>> {
  const uniq = [...new Set(candidateIds.filter((id) => id.trim().length > 0))];
  const allowed = new Set<string>();
  if (uniq.length === 0) return allowed;
  if (typeof supabase.from !== "function") return allowed;

  try {
    const { data: tenantRow } = await supabase
      .from("tenants")
      .select("user_id")
      .eq("id", tenantId)
      .maybeSingle();
    const tenantOwnerId = (tenantRow as { user_id: string | null } | null)?.user_id ?? null;
    if (tenantOwnerId && uniq.includes(tenantOwnerId)) allowed.add(tenantOwnerId);

    const chunk = 100;
    for (let i = 0; i < uniq.length; i += chunk) {
      const slice = uniq.slice(i, i + chunk);
      const { data } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", tenantId)
        .in("user_id", slice);
      for (const row of (data ?? []) as { user_id: string }[]) allowed.add(row.user_id);
    }
  } catch {
    return allowed;
  }
  return allowed;
}

export async function resolveTenantActorLabels(
  supabase: SupabaseClient,
  tenantId: string,
  candidateIds: string[]
): Promise<Record<string, string>> {
  const allowed = await collectTenantScopedUserIds(supabase, tenantId, candidateIds);
  const admin = getAdminClient();
  const out: Record<string, string> = {};
  if (!admin || allowed.size === 0) return out;

  const ids = [...allowed];
  const chunk = 12;
  for (let i = 0; i < ids.length; i += chunk) {
    const slice = ids.slice(i, i + chunk);
    const results = await Promise.all(
      slice.map(async (userId) => {
        try {
          const { data, error } = await admin.auth.admin.getUserById(userId);
          if (error || !data?.user) return { userId, label: null as string | null };
          return { userId, label: actorLabelFromAuthUser(data.user) };
        } catch {
          return { userId, label: null as string | null };
        }
      })
    );
    for (const { userId, label } of results) {
      if (label) out[userId] = label;
    }
  }
  return out;
}

export function withActorLabel<T extends { user_id: string }>(
  row: T,
  labels: Record<string, string>
): T & { user_label: string } {
  return {
    ...row,
    user_label: actorDisplayLabel(row.user_id, labels[row.user_id]),
  };
}

export function actorLabelForId(
  userId: string | null | undefined,
  labels: Record<string, string>
): string | null {
  if (!userId) return null;
  return actorDisplayLabel(userId, labels[userId]);
}
