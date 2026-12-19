"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/ui/ErrorState";
import { translateApiError } from "@/lib/i18n/api-error-messages";

export default function GovernanceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const tErr = useTranslations("apiErrors");
  useEffect(() => {
    console.error("Governance dashboard error:", error);
  }, [error]);

  return (
    <main className="mx-auto max-w-4xl px-aistroyka-4 py-aistroyka-8">
      <ErrorState
        message={translateApiError(error.message || "Failed to load AI Governance dashboard.", tErr)}
        onRetry={reset}
      />
    </main>
  );
}
