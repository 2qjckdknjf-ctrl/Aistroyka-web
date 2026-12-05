import { describe, expect, it } from "vitest";
import {
  ANNUAL_MONTHS_CHARGED,
  AI_OVERAGE_100,
  COMMERCIAL_PACKAGES,
  EXTRA_SEAT,
  getCommercialPackageById,
  getCommercialPackageByPlanCode,
  stripePriceEnvKey,
} from "./commercial-packages";

describe("commercial-packages catalog", () => {
  it("locks Starter/Team/Business prices and seats", () => {
    const starter = getCommercialPackageById("starter");
    expect(starter.seatsIncluded).toBe(3);
    expect(starter.priceMonthlyEur).toBe(89);
    expect(starter.priceAnnualEur).toBe(888);
    expect(starter.aiPhotosMonthly).toBe(600);
    expect(starter.selfServe).toBe(true);

    const team = getCommercialPackageById("team");
    expect(team.seatsIncluded).toBe(20);
    expect(team.priceMonthlyEur).toBe(349);
    expect(team.aiPhotosMonthly).toBe(4000);

    const business = getCommercialPackageById("business");
    expect(business.seatsIncluded).toBe(100);
    expect(business.priceMonthlyEur).toBe(1290);
    expect(business.aiPhotosMonthly).toBe(15000);
  });

  it("marks Enterprise as contact-only", () => {
    const ent = getCommercialPackageById("enterprise");
    expect(ent.selfServe).toBe(false);
    expect(ent.priceMonthlyEur).toBeNull();
  });

  it("locks extra seat and AI overage economics", () => {
    expect(EXTRA_SEAT.priceMonthlyEur).toBe(29);
    expect(EXTRA_SEAT.aiPhotosPerUnit).toBe(200);
    expect(AI_OVERAGE_100.priceEur).toBe(9);
    expect(AI_OVERAGE_100.photos).toBe(100);
    expect(AI_OVERAGE_100.budgetUsd).toBe(9);
  });

  it("maps plan codes and env keys", () => {
    expect(getCommercialPackageByPlanCode("client_personal")?.id).toBe("starter");
    expect(stripePriceEnvKey("client_personal", "monthly")).toBe(
      "STRIPE_PRICE_CLIENT_PERSONAL_MONTHLY"
    );
    expect(COMMERCIAL_PACKAGES).toHaveLength(4);
  });
});
