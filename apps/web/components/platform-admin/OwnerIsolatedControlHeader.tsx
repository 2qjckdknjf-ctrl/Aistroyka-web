"use client";

import { useTranslations } from "next-intl";

export function OwnerIsolatedControlHeader() {
  const tPage = useTranslations("dashboardPageMeta");

  return (
    <p className="text-aistroyka-caption font-semibold uppercase tracking-wide text-aistroyka-text-tertiary">
      {tPage("ownerIsolatedControlLayer")}
    </p>
  );
}
