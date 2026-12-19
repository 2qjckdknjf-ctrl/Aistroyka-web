"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

const storageKey = (projectId: string) => `aistroyka.project.setup.${projectId}`;

export function ProjectSetupNotesBanner({
  projectId,
  persistedNotes,
  address,
  clientLabel,
}: {
  projectId: string;
  persistedNotes?: string | null;
  address?: string | null;
  clientLabel?: string | null;
}) {
  const t = useTranslations("projects");
  const [notes, setNotes] = useState<string | null>(persistedNotes?.trim() || null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (persistedNotes?.trim()) {
      setNotes(persistedNotes.trim());
      return;
    }
    if (typeof window === "undefined") return;
    try {
      const value = sessionStorage.getItem(storageKey(projectId));
      setNotes(value && value.trim() ? value.trim() : null);
    } catch {
      setNotes(null);
    }
  }, [projectId, persistedNotes]);

  const showAddress = Boolean(address?.trim());
  const showClient = Boolean(clientLabel?.trim());
  const showNotes = Boolean(notes) && !dismissed;
  if (!showAddress && !showClient && !showNotes) return null;

  function dismiss() {
    try {
      sessionStorage.removeItem(storageKey(projectId));
    } catch {
      /* ignore */
    }
    setDismissed(true);
    setNotes(null);
  }

  return (
    <div className="canon-glass flex flex-col gap-3 p-4">
      {showAddress || showClient ? (
        <div className="flex flex-col gap-1 text-sm text-[var(--canon-text-secondary)]">
          {showAddress ? (
            <p>
              <span className="font-medium text-[var(--canon-gold)]">{t("setupAddressLabel")}: </span>
              {address?.trim()}
            </p>
          ) : null}
          {showClient ? (
            <p>
              <span className="font-medium text-[var(--canon-gold)]">{t("setupClientLabel")}: </span>
              {clientLabel?.trim()}
            </p>
          ) : null}
        </div>
      ) : null}
      {showNotes ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--canon-gold)]">{t("setupNotesBannerTitle")}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--canon-text-secondary)]">{notes}</p>
          </div>
          <button type="button" className="canon-ghost-btn !text-xs shrink-0" onClick={dismiss}>
            {t("setupNotesDismiss")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
