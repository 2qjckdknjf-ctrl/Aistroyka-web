"use client";

/**
 * Billing checkout success return (Step 16).
 * User-facing: "Checkout initiated / awaiting confirmation".
 * Success redirect ≠ subscription activation. Activation via webhook/event processor.
 */

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";

export default function BillingReturnPage() {
  const t = useTranslations("billingPage");
  return (
    <DashboardGlassCard className="max-w-lg mx-auto mt-aistroyka-12 border-l-4 border-l-aistroyka-success">
      <h2 className="text-aistroyka-title2 font-semibold text-aistroyka-text-primary">
        {t("returnTitle")}
      </h2>
      <p className="mt-2 text-aistroyka-subheadline text-aistroyka-text-secondary">
        {t("returnMessage")}
      </p>
      <Link
        href="/billing"
        className="mt-4 inline-block text-aistroyka-subheadline font-medium text-aistroyka-accent hover:underline"
      >
        {t("backToBilling")}
      </Link>
    </DashboardGlassCard>
  );
}
