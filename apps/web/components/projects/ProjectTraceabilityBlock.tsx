"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { TraceItem } from "@/lib/domain/traceability/traceability.types";

interface ProjectTraceabilityBlockProps {
  items: TraceItem[];
  truncated?: boolean;
  title?: string;
  emptyMessage?: string;
  maxItems?: number;
  /** Fallback when a row has no targetUrl. */
  fallbackHref?: string;
}

function formatRelativeTime(
  iso: string,
  locale: string,
  t: (key: string, values?: Record<string, string | number | Date>) => string
): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return t("justNow");
  if (diffMins < 60) return t("minutesAgo", { count: diffMins });
  if (diffHours < 24) return t("hoursAgo", { count: diffHours });
  if (diffDays < 7) return t("daysAgo", { count: diffDays });
  return d.toLocaleDateString(locale);
}

function pointerLabel(p: TraceItem["linkedPointers"][0]): string {
  const t = p.entityType.replace(/_/g, " ");
  return `${t} · ${p.entityId.slice(0, 8)}…`;
}

export function ProjectTraceabilityBlock({
  items,
  truncated,
  title,
  emptyMessage,
  maxItems,
  fallbackHref = "/dashboard/projects",
}: ProjectTraceabilityBlockProps) {
  const locale = useLocale();
  const t = useTranslations("dashboardDetail");
  const displayed = maxItems ? items.slice(0, maxItems) : items;
  const heading = title ?? t("auditTraceabilityTitle");
  const empty = emptyMessage ?? t("auditTraceabilityEmpty");

  if (displayed.length === 0) {
    return (
      <div className="rounded-lg border border-aistroyka-border-subtle bg-aistroyka-surface p-4">
        <h3 className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">
          {heading}
        </h3>
        <p className="mt-2 text-sm text-aistroyka-text-secondary">{empty}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-aistroyka-border-subtle bg-aistroyka-surface overflow-hidden">
      <div className="p-4 pb-2">
        <h3 className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">
          {heading}
        </h3>
        <p className="mt-1 text-xs text-aistroyka-text-tertiary">{t("auditTraceabilityHint")}</p>
      </div>
      <ul className="divide-y divide-aistroyka-border-subtle">
        {displayed.map((item) => (
          <li key={item.id}>
            <Link
              href={item.targetUrl ?? fallbackHref}
              className="block p-4 hover:bg-aistroyka-surface-raised transition-colors"
            >
              <p className="text-sm font-medium text-aistroyka-text-primary">{item.title}</p>
              {item.summary ? (
                <p className="mt-0.5 text-xs text-aistroyka-text-secondary">{item.summary}</p>
              ) : null}
              {item.reasonNote ? (
                <p className="mt-1 text-xs text-aistroyka-text-secondary italic">
                  {t("traceNote", { note: item.reasonNote })}
                </p>
              ) : null}
              {item.linkedPointers.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {item.linkedPointers.map((p, i) => (
                    <li
                      key={`${item.id}-lp-${i}`}
                      className="rounded border border-aistroyka-border-subtle px-2 py-0.5 text-[10px] uppercase tracking-wide text-aistroyka-text-tertiary"
                    >
                      {pointerLabel(p)}
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="mt-2 text-xs text-aistroyka-text-tertiary">
                {formatRelativeTime(item.occurredAt, locale, t)}
                {item.actorId ? (
                  <span className="ml-2">
                    {item.actorLabel ? (
                      <span className="text-aistroyka-text-secondary">{item.actorLabel}</span>
                    ) : (
                      <span className="font-mono">{t("traceActor", { id: item.actorId.slice(0, 8) })}</span>
                    )}
                  </span>
                ) : null}
              </p>
            </Link>
          </li>
        ))}
      </ul>
      {truncated ? (
        <p className="p-4 pt-0 text-xs text-aistroyka-text-tertiary">{t("traceListTruncated")}</p>
      ) : null}
    </div>
  );
}
