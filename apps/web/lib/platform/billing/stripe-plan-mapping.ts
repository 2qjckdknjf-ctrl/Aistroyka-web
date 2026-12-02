/**
 * Map Stripe price IDs / metadata → canonical PlanCode.
 * Paid prices must NEVER resolve to FREE entitlements.
 */

import type { PlanCode } from "@aistroyka/contracts";
import {
  COMMERCIAL_PACKAGES,
  stripeExtraSeatEnvKey,
  stripePriceEnvKey,
  type BillingCyclePublic,
} from "./commercial-packages";

export type StripePlanResolveResult =
  | { kind: "plan"; planCode: PlanCode; legacyTier: "PRO" | "ENTERPRISE" }
  | { kind: "extra_seat" }
  | { kind: "ai_overage" }
  | { kind: "unmapped"; reason: string };

const SELF_SERVE_PLANS: PlanCode[] = ["client_personal", "team_contractor", "business_operations"];
const CYCLES: BillingCyclePublic[] = ["monthly", "annual"];

function envPrice(name: string): string {
  if (typeof process === "undefined" || !process.env) return "";
  return (process.env[name] ?? "").trim();
}

/** Paid Starter must not use FREE tier column — gate treats FREE alone as unpaid. */
export function planCodeToLegacyTier(planCode: PlanCode): "PRO" | "ENTERPRISE" {
  switch (planCode) {
    case "client_personal":
    case "team_contractor":
      return "PRO";
    case "business_operations":
    case "enterprise":
      return "ENTERPRISE";
    default: {
      const _exhaustive: never = planCode;
      return _exhaustive;
    }
  }
}

function buildPriceIdIndex(): Map<string, StripePlanResolveResult> {
  const map = new Map<string, StripePlanResolveResult>();
  for (const planCode of SELF_SERVE_PLANS) {
    for (const cycle of CYCLES) {
      const id = envPrice(stripePriceEnvKey(planCode, cycle));
      if (id) {
        map.set(id, {
          kind: "plan",
          planCode,
          legacyTier: planCodeToLegacyTier(planCode),
        });
      }
    }
  }
  for (const cycle of CYCLES) {
    const seatId = envPrice(stripeExtraSeatEnvKey(cycle));
    if (seatId) map.set(seatId, { kind: "extra_seat" });
  }
  const overage = envPrice("STRIPE_PRICE_AI_OVERAGE_100");
  if (overage) map.set(overage, { kind: "ai_overage" });
  return map;
}

const VALID_PLAN_CODES = new Set<string>(COMMERCIAL_PACKAGES.map((p) => p.planCode));

function planCodeFromMetadata(raw: string | null | undefined): PlanCode | null {
  if (!raw) return null;
  const v = raw.trim();
  if (!VALID_PLAN_CODES.has(v)) return null;
  return v as PlanCode;
}

/**
 * Resolve a Stripe price id (and optional metadata) to a commercial mapping.
 * Never returns FREE.
 */
export function resolveStripePriceMapping(input: {
  priceId: string | null | undefined;
  priceMetadataPlanCode?: string | null;
  productMetadataPlanCode?: string | null;
}): StripePlanResolveResult {
  const priceId = (input.priceId ?? "").trim();
  if (priceId) {
    const fromEnv = buildPriceIdIndex().get(priceId);
    if (fromEnv) return fromEnv;
  }

  const meta =
    planCodeFromMetadata(input.priceMetadataPlanCode) ??
    planCodeFromMetadata(input.productMetadataPlanCode);
  if (meta) {
    if (meta === "enterprise") {
      return { kind: "plan", planCode: meta, legacyTier: "ENTERPRISE" };
    }
    return { kind: "plan", planCode: meta, legacyTier: planCodeToLegacyTier(meta) };
  }

  const lower = priceId.toLowerCase();
  if (lower.includes("extra_user") || lower.includes("extra-seat") || lower.includes("extra_seat")) {
    return { kind: "extra_seat" };
  }
  if (lower.includes("overage") || lower.includes("ai_overage")) {
    return { kind: "ai_overage" };
  }

  return {
    kind: "unmapped",
    reason: priceId ? `unmapped_price:${priceId.slice(0, 24)}` : "missing_price_id",
  };
}
