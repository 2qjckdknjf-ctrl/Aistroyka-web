import type { SupabaseClient } from "@supabase/supabase-js";
import type { TenantContext } from "@/lib/tenant/tenant.types";
import { getLimitsForTenant } from "@/lib/platform/subscription/subscription.service";
import { canReadProjects, canManageProjects } from "./project.policy";
import * as repo from "./project.repository";
import type { Project } from "./project.types";
import {
  PROJECT_ADDRESS_MAX_LENGTH,
  PROJECT_CLIENT_LABEL_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
  PROJECT_SETUP_NOTES_MAX_LENGTH,
  composeFallbackProjectName,
  hasProjectSetupFields,
  normalizeOptionalText,
  type ProjectSetupFields,
} from "./project-setup";

export async function listProjects(
  supabase: SupabaseClient,
  ctx: TenantContext
): Promise<{ data: Project[]; error: string | null }> {
  if (!canReadProjects(ctx)) return { data: [], error: "Insufficient rights" };
  const data = await repo.listByTenant(supabase, ctx.tenantId);
  return { data, error: null };
}

export async function getProject(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string
): Promise<{ data: Project | null; error: string | null }> {
  if (!canReadProjects(ctx)) return { data: null, error: "Insufficient rights" };
  const data = await repo.getById(supabase, projectId, ctx.tenantId);
  return { data, error: null };
}

/**
 * Internal workspace project resolver.
 * Explicit alias used by multiple manager/internal routes and tests.
 */
export async function getProjectForInternalWorkspace(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string
): Promise<{ data: Project | null; error: string | null }> {
  return getProject(supabase, ctx, projectId);
}

export async function createProject(
  supabase: SupabaseClient,
  ctx: TenantContext,
  name: string,
  setupInput?: { address?: unknown; client_label?: unknown; notes?: unknown }
): Promise<{ id: string; setup_persisted: boolean } | { error: string }> {
  if (!canManageProjects(ctx)) return { error: "Insufficient rights: only member and above can create projects" };
  const trimmed = name.trim();
  if (!trimmed) return { error: "name is required" };
  if (trimmed.length > PROJECT_NAME_MAX_LENGTH) return { error: "Project name must be at most 200 characters" };

  const setup: ProjectSetupFields = {
    address: normalizeOptionalText(setupInput?.address, PROJECT_ADDRESS_MAX_LENGTH),
    client_label: normalizeOptionalText(setupInput?.client_label, PROJECT_CLIENT_LABEL_MAX_LENGTH),
    setup_notes: normalizeOptionalText(setupInput?.notes, PROJECT_SETUP_NOTES_MAX_LENGTH),
  };

  const limits = await getLimitsForTenant(supabase, ctx.tenantId);
  const projectCount = await repo.countByTenant(supabase, ctx.tenantId);
  if (projectCount >= limits.max_projects) {
    return {
      error: "Insufficient quota: project limit reached for your plan. Upgrade your subscription or contact sales.",
    };
  }

  const created = await repo.create(supabase, ctx.tenantId, trimmed, setup);
  if (!created) return { error: "Failed to create project" };
  if (created.setupPersisted || !hasProjectSetupFields(setup)) {
    return { id: created.project.id, setup_persisted: created.setupPersisted };
  }

  const fallbackName = composeFallbackProjectName(trimmed, setup.address, setup.client_label);
  if (fallbackName.length <= PROJECT_NAME_MAX_LENGTH && fallbackName !== created.project.name) {
    await repo.rename(supabase, created.project.id, ctx.tenantId, fallbackName);
  }
  return { id: created.project.id, setup_persisted: false };
}
