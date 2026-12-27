import type { SupabaseClient } from "@supabase/supabase-js";
import { hasProjectSetupFields, isMissingProjectSetupColumns, type ProjectSetupFields } from "./project-setup";
import type { Project } from "./project.types";

const PROJECT_BASE_SELECT = "id, name, tenant_id, created_at, client_portal_enabled";
const PROJECT_SETUP_SELECT = `${PROJECT_BASE_SELECT}, address, client_label, setup_notes`;

export type CreateProjectResult = {
  project: Project;
  setupPersisted: boolean;
};

export async function listByTenant(supabase: SupabaseClient, tenantId: string): Promise<Project[]> {
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, tenant_id, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data ?? []) as Project[];
}

/** Count projects in tenant (all rows; no archive flag on projects table). */
export async function countByTenant(supabase: SupabaseClient, tenantId: string): Promise<number> {
  const { count, error } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId);
  if (error || count == null) return 0;
  return count;
}

export async function getById(supabase: SupabaseClient, projectId: string, tenantId: string): Promise<Project | null> {
  const withSetup = await supabase
    .from("projects")
    .select(PROJECT_SETUP_SELECT)
    .eq("id", projectId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!withSetup.error && withSetup.data) return withSetup.data as Project;
  if (withSetup.error && !isMissingProjectSetupColumns(withSetup.error)) return null;

  const fallback = await supabase
    .from("projects")
    .select(PROJECT_BASE_SELECT)
    .eq("id", projectId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (fallback.error || !fallback.data) return null;
  return fallback.data as Project;
}

export async function create(
  supabase: SupabaseClient,
  tenantId: string,
  name: string,
  setup?: ProjectSetupFields
): Promise<CreateProjectResult | null> {
  const trimmed = name.trim();
  if (hasProjectSetupFields(setup)) {
    const withSetup = await supabase
      .from("projects")
      .insert({
        tenant_id: tenantId,
        name: trimmed,
        address: setup?.address ?? null,
        client_label: setup?.client_label ?? null,
        setup_notes: setup?.setup_notes ?? null,
      })
      .select(PROJECT_SETUP_SELECT)
      .single();
    if (!withSetup.error && withSetup.data) {
      return { project: withSetup.data as Project, setupPersisted: true };
    }
    if (!isMissingProjectSetupColumns(withSetup.error)) return null;
  }

  const fallback = await supabase
    .from("projects")
    .insert({ tenant_id: tenantId, name: trimmed })
    .select("id, name, tenant_id, created_at")
    .single();
  if (fallback.error || !fallback.data) return null;
  return { project: fallback.data as Project, setupPersisted: false };
}

export async function rename(
  supabase: SupabaseClient,
  projectId: string,
  tenantId: string,
  name: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("projects")
    .update({ name: name.trim() })
    .eq("id", projectId)
    .eq("tenant_id", tenantId)
    .select("id")
    .maybeSingle();
  return !error && Boolean(data);
}

export async function listByIds(
  supabase: SupabaseClient,
  tenantId: string,
  projectIds: string[]
): Promise<Project[]> {
  const ids = [...new Set(projectIds)].filter(Boolean);
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, tenant_id, created_at")
    .eq("tenant_id", tenantId)
    .in("id", ids);
  if (error) return [];
  return (data ?? []) as Project[];
}

export async function listByUserMembership(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<Project[]> {
  const { data, error } = await supabase
    .from("project_members")
    .select("project_id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId);
  if (error) return [];
  const ids = (data ?? [])
    .map((row) => (row as { project_id?: string }).project_id)
    .filter((id): id is string => typeof id === "string");
  return listByIds(supabase, tenantId, ids);
}

export async function updateClientPortalSettings(
  supabase: SupabaseClient,
  projectId: string,
  tenantId: string,
  input: { client_portal_enabled?: boolean; client_show_budget_summary?: boolean }
): Promise<{ client_portal_enabled: boolean | null; client_show_budget_summary: boolean | null } | null> {
  const patch: Record<string, unknown> = {};
  if (input.client_portal_enabled !== undefined) {
    patch.client_portal_enabled = input.client_portal_enabled;
  }
  if (input.client_show_budget_summary !== undefined) {
    patch.client_show_budget_summary = input.client_show_budget_summary;
  }
  if (Object.keys(patch).length === 0) return null;
  const { data, error } = await supabase
    .from("projects")
    .update(patch)
    .eq("id", projectId)
    .eq("tenant_id", tenantId)
    .select("client_portal_enabled, client_show_budget_summary")
    .maybeSingle();
  if (error || !data) return null;
  return data as { client_portal_enabled: boolean | null; client_show_budget_summary: boolean | null };
}
