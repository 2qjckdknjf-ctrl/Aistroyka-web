/**
 * Locked commercial subscription catalog (2026-11-30).
 * Prices are EUR net (before IVA). Source of truth for product copy + Stripe env keys.
 * Docs: docs/business/AISTROYKA_SUBSCRIPTION_PRICING_APPROVED_2026-11-30.md
 */

import type { PlanCode } from "@aistroyka/contracts";

export type CommercialPackageId = "starter" | "team" | "business" | "enterprise";
export type BillingCyclePublic = "monthly" | "annual";

export type CommercialPackage = {
  id: CommercialPackageId;
  planCode: PlanCode;
  /** Public marketing name */
  name: string;
  seatsIncluded: number | "custom";
  /** Net EUR monthly list price; null = contact sales */
  priceMonthlyEur: number | null;
  /** Net EUR annual total, matching the Stripe catalog; null = contact sales */
  priceAnnualEur: number | null;
  /** AI photo analyses included per month */
  aiPhotosMonthly: number | "custom";
  selfServe: boolean;
};

/** Extra seat add-on (sold per seat). */
export const EXTRA_SEAT = {
  code: "extra_users" as const,
  priceMonthlyEur: 29,
  priceAnnualEur: 288,
  seatsPerUnit: 1,
  aiPhotosPerUnit: 200,
  mobileWorkersPerUnit: 1,
} as const;

/** AI overage pack. */
export const AI_OVERAGE_100 = {
  code: "ai_overage_100" as const,
  priceEur: 9,
  photos: 100,
  /**
   * USD budget top-up applied to legacy `entitlements.ai_budget_usd` / checkQuota.
   * Keeps the USD gate aligned with photo-pack purchases until usage is fully photo-metered.
   */
  budgetUsd: 9,
} as const;

/** Annual discount marketed as −17% (charge 10× monthly). */
export const ANNUAL_MONTHS_CHARGED = 10;

export const COMMERCIAL_PACKAGES: readonly CommercialPackage[] = [
  {
    id: "starter",
    planCode: "client_personal",
    name: "Starter",
    seatsIncluded: 3,
    priceMonthlyEur: 89,
    priceAnnualEur: 888,
    aiPhotosMonthly: 600,
    selfServe: true,
  },
  {
    id: "team",
    planCode: "team_contractor",
    name: "Team",
    seatsIncluded: 20,
    priceMonthlyEur: 349,
    priceAnnualEur: 3480,
    aiPhotosMonthly: 4000,
    selfServe: true,
  },
  {
    id: "business",
    planCode: "business_operations",
    name: "Business",
    seatsIncluded: 100,
    priceMonthlyEur: 1290,
    priceAnnualEur: 12840,
    aiPhotosMonthly: 15000,
    selfServe: true,
  },
  {
    id: "enterprise",
    planCode: "enterprise",
    name: "Enterprise",
    seatsIncluded: "custom",
    priceMonthlyEur: null,
    priceAnnualEur: null,
    aiPhotosMonthly: "custom",
    selfServe: false,
  },
] as const;

export function getCommercialPackageById(id: CommercialPackageId): CommercialPackage {
  const found = COMMERCIAL_PACKAGES.find((p) => p.id === id);
  if (!found) {
    throw new Error(`Unknown commercial package: ${id}`);
  }
  return found;
}

export function getCommercialPackageByPlanCode(planCode: PlanCode): CommercialPackage | null {
  return COMMERCIAL_PACKAGES.find((p) => p.planCode === planCode) ?? null;
}

/** Env key for Stripe Price ID for a self-serve plan + cycle. */
export function stripePriceEnvKey(planCode: PlanCode, cycle: BillingCyclePublic): string {
  return `STRIPE_PRICE_${planCode.toUpperCase()}_${cycle.toUpperCase()}`;
}

export function stripeExtraSeatEnvKey(cycle: BillingCyclePublic): string {
  return `STRIPE_PRICE_EXTRA_USERS_${cycle.toUpperCase()}`;
}

export const STRIPE_AI_OVERAGE_ENV_KEY = "STRIPE_PRICE_AI_OVERAGE_100";
