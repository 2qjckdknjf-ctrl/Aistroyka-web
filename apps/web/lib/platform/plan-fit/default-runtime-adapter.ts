/**
 * Default runtime adapter. Source order (Step 4):
 * 1) Persisted canonical selected plan (workspace_plan_state)
 * 2) Legacy tier bridge (entitlements then tenants.plan)
 * Conflict handling and safe default applied in service layer.
 */

import { resolveStripePriceMapping } from "../billing/stripe-plan-mapping";
import { COMMERCIAL_PACKAGES, EXTRA_SEAT } from "../billing/commercial-packages";
import { sumAiOverageCredits } from "../billing/ai-overage";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getWorkspaceSelectedPlanState } from "./persistence/workspace-plan-state.repository";
import { getTierForTenant } from "../subscription/subscription.service";
import type { WorkspacePlanRuntimeAdapter } from "./runtime-adapter.types";
import type { WorkspacePlanRuntimeSource } from "./runtime-source.types";
import type { LegacyTier } from "./bridge.types";

const VALID_LEGACY_TIERS: LegacyTier[] = ["FREE", "PRO", "ENTERPRISE"];

function normalizeToLegacyTier(tier: string): LegacyTier | null {
  const u = tier.toUpperCase();
  if (VALID_LEGACY_TIERS.includes(u as LegacyTier)) return u as LegacyTier;
  return null;
}

/**
 * Default adapter: 1) read workspace_plan_state (persisted canonical plan), 2) else getTierForTenant.
 */
export const defaultWorkspacePlanRuntimeAdapter: WorkspacePlanRuntimeAdapter = {
  async getRuntimeSource(
    supabase: SupabaseClient,
    workspaceId: string
  ): Promise<WorkspacePlanRuntimeSource> {
    // A verified, tenant-scoped paid subscription outranks an onboarding recommendation.
    const { data: billing } = await supabase.from("billing_customers").select("plan, status").eq("tenant_id", workspaceId).maybeSingle();
    if (billing && ["active", "trialing"].includes(billing.status ?? "")) {
      const mapped = resolveStripePriceMapping({ priceId: billing.plan });
      const plan = mapped.kind === "plan" ? COMMERCIAL_PACKAGES.find(p => p.planCode === mapped.planCode) : null;
      if (mapped.kind === "plan" && plan && typeof plan.seatsIncluded === "number" && typeof plan.aiPhotosMonthly === "number") {
        const { data: entitlements } = await supabase.from("entitlements").select("max_workers").eq("tenant_id", workspaceId).maybeSingle();
        const seats = entitlements?.max_workers ?? plan.seatsIncluded;
        const overagePhotos = await sumAiOverageCredits(supabase, workspaceId);
        return { workspaceId, canonicalPlanCode: mapped.planCode, overrides: { limits: {
          maxUsers: seats, maxActiveMobileWorkers: seats,
          maxMonthlyAiRequests:
            plan.aiPhotosMonthly +
            Math.max(0, seats - plan.seatsIncluded) * EXTRA_SEAT.aiPhotosPerUnit +
            overagePhotos,
        } }, _meta: { source: "tenant_billing" } };
      }
    }
    const persisted = await getWorkspaceSelectedPlanState(supabase, workspaceId);
    if (persisted) {
      return {
        workspaceId,
        canonicalPlanCode: persisted.canonicalPlanCode,
        addOnCodes: persisted.addOnCodes.length ? persisted.addOnCodes : undefined,
        _meta: { source: "workspace_plan_state" },
      };
    }
    const tier = await getTierForTenant(supabase, workspaceId);
    const legacyTier = tier != null ? normalizeToLegacyTier(tier) : null;
    return {
      workspaceId,
      legacyTier: legacyTier ?? undefined,
      _meta: { source: "entitlements_then_tenants" },
    };
  },
};
