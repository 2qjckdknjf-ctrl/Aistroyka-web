import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { StakeholderInviteCanonPage } from "./StakeholderInviteCanonPage";

export default async function StakeholderInvitePage() {
  const t = await getTranslations("common");
  return (
    <Suspense
      fallback={
        <div className="canon-glass p-8 text-center text-[var(--canon-text-muted)]" role="status">
          {t("loading")}
        </div>
      }
    >
      <StakeholderInviteCanonPage />
    </Suspense>
  );
}
