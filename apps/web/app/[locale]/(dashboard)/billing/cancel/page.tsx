"use client";

/**
 * Billing checkout cancel return (Step 16).
 * User-facing: "Checkout cancelled".
 */

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";

export default function BillingCancelPage() {
  const t = useTranslations("billingPage");
  return (
    <DashboardGlassCard className="max-w-lg mx-auto mt-aistroyka-12 border-l-4 border-l-aistroyka-border-subtle">
      <h2 className="text-aistroyka-title2 font-semibold text-aistroyka-text-primary">
        {t("cancelTitle")}
      </h2>
      <p className="mt-2 text-aistroyka-subheadline text-aistroyka-text-secondary">
        {t("cancelMessage")}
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
