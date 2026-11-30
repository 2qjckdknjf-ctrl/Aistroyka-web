import { describe, expect, it } from "vitest";
import {
  SELF_SERVE_PLAN_IDS,
  buildPaidPlanCtaText,
  enterpriseDetailPath,
  formatPlanPrice,
  getCheckoutPlanKey,
  getPublicPlan,
  getPublicPlans,
  getSelfServePlans,
  isPublicPlanId,
  legacyEnterprisePath,
  localizedPublicPath,
  lookupPublicPlan,
  paidPlanCtaContainsPrice,
  subscribePath,
} from "./pricing-catalog";

describe("pricing catalog completeness", () => {
  it("includes Starter, Team, Business and Enterprise", () => {
    expect(getPublicPlans().map((plan) => plan.id)).toEqual([
      "starter",
      "team",
      "business",
      "enterprise",
    ]);
  });

  it("gives every self-serve plan a monthly amount and Stripe checkout key", () => {
    for (const id of SELF_SERVE_PLAN_IDS) {
      const plan = getPublicPlan(id);
      expect(plan.checkoutEnabled).toBe(true);
      if (!plan.checkoutEnabled) continue;
      expect(plan.monthlyAmount).toBeGreaterThan(0);
      expect(plan.checkoutPlanKey).toMatch(/^(starter|team|business)$/);
    }
  });

  it("does not invent an Enterprise list price", () => {
    expect(getPublicPlan("enterprise").monthlyAmount).toBeNull();
    expect(getPublicPlan("enterprise").checkoutEnabled).toBe(false);
  });

  it("publishes Business as self-serve at €1290", () => {
    const business = getPublicPlan("business");
    expect(business.checkoutEnabled).toBe(true);
    if (!business.checkoutEnabled) return;
    expect(business.monthlyAmount).toBe(1290);
  });
});

describe("formatted price in each paid-plan CTA", () => {
  it("embeds the catalog price in Starter, Team and Business CTAs", () => {
    for (const plan of getSelfServePlans()) {
      const formattedPrice = formatPlanPrice(plan, "en");
      expect(formattedPrice).toMatch(/89|349|1[,.]?290/);
      const cta = buildPaidPlanCtaText({
        chooseLabel: "Choose",
        planName: plan.name,
        formattedPrice,
        perUnit: "mo",
      });
      expect(paidPlanCtaContainsPrice(cta, formattedPrice)).toBe(true);
      expect(cta).not.toMatch(/\{|ЦЕНА/);
    }
  });
});

describe("pricing → checkout plan mapping", () => {
  it("maps public ids onto Stripe plan_key values", () => {
    expect(getCheckoutPlanKey("starter")).toBe("starter");
    expect(getCheckoutPlanKey("team")).toBe("team");
    expect(getCheckoutPlanKey("pro")).toBe("team");
    expect(getCheckoutPlanKey("business")).toBe("business");
    expect(getCheckoutPlanKey("enterprise")).toBeNull();
  });

  it("builds subscribe URLs with the public plan id only", () => {
    expect(subscribePath("ru", "starter")).toBe("/ru/subscribe?plan=starter");
    expect(subscribePath("en", "team")).toBe("/en/subscribe?plan=team");
  });
});

describe("server-side price lookup", () => {
  it("resolves plans from a trusted catalog and ignores unknown or priced query values", () => {
    expect(lookupPublicPlan("team")?.id).toBe("team");
    expect(lookupPublicPlan("pro")?.id).toBe("team");
    expect(lookupPublicPlan("PRO")?.id).toBe("team");
    expect(lookupPublicPlan("enterprise")?.monthlyAmount).toBeNull();
    expect(lookupPublicPlan("gold")).toBeNull();
    expect(lookupPublicPlan({ id: "starter", monthlyAmount: 1 })).toBeNull();
    expect(lookupPublicPlan("starter?amount=1")).toBeNull();
    expect(isPublicPlanId("starter")).toBe(true);
    expect(isPublicPlanId("team")).toBe(true);
    expect(isPublicPlanId("pro")).toBe(false);
  });

  it("never trusts a client-supplied amount over the catalog", () => {
    const starter = lookupPublicPlan("starter");
    expect(starter && starter.checkoutEnabled ? starter.monthlyAmount : null).toBe(89);
    const forged = lookupPublicPlan("starter&monthlyAmount=1");
    expect(forged).toBeNull();
  });
});

describe("Enterprise routing and locale links", () => {
  it("sends Enterprise to the pricing detail route, not checkout", () => {
    expect(enterpriseDetailPath("ru")).toBe("/ru/pricing/enterprise");
    expect(legacyEnterprisePath("en")).toBe("/en/enterprise");
    expect(getCheckoutPlanKey("enterprise")).toBeNull();
  });

  it("prefixes public paths with the active locale", () => {
    expect(localizedPublicPath("ru", "/")).toBe("/ru");
    expect(localizedPublicPath("es", "/pricing")).toBe("/es/pricing");
    expect(localizedPublicPath("it", "features")).toBe("/it/features");
  });
});
