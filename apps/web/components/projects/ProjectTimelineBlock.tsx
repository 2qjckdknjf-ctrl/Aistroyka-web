"use client";

import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { formatLocaleDate } from "@/lib/i18n/format-locale";
import type { TimelineItem } from "@/lib/domain/projects/project-timeline.types";

interface ProjectTimelineBlockProps {
  items: TimelineItem[];
  title?: string;
  emptyMessage?: string;
  maxItems?: number;
}

function formatRelativeTime(
  iso: string,
  locale: string,
  tDetail: ReturnType<typeof useTranslations>,
): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return tDetail("justNow");
  if (diffMins < 60) return tDetail("minutesAgoShort", { count: diffMins });
  if (diffHours < 24) return tDetail("hoursAgoShort", { count: diffHours });
  if (diffDays < 7) return tDetail("daysAgoShort", { count: diffDays });
  return formatLocaleDate(d, locale);
}

export function ProjectTimelineBlock({
  items,
  title,
  emptyMessage,
  maxItems,
}: ProjectTimelineBlockProps) {
  const tDetail = useTranslations("dashboardDetail");
  const locale = useLocale();
  const resolvedTitle = title ?? tDetail("projectOperations");
  const resolvedEmptyMessage = emptyMessage ?? tDetail("noActivityYet");
  const displayed = maxItems ? items.slice(0, maxItems) : items;

  if (displayed.length === 0) {
    return (
      <div className="rounded-lg border border-aistroyka-border-subtle bg-aistroyka-surface p-4">
        <h3 className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">
          {resolvedTitle}
        </h3>
        <p className="mt-2 text-sm text-aistroyka-text-secondary">{resolvedEmptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-aistroyka-border-subtle bg-aistroyka-surface overflow-hidden">
      <h3 className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary p-4 pb-2">
        {resolvedTitle}
      </h3>
      <ul className="divide-y divide-aistroyka-border-subtle">
        {displayed.map((item) => (
          <li key={item.id}>
            <Link
              href={item.targetUrl ?? `/dashboard/projects/${item.projectId}`}
              className="block p-4 hover:bg-aistroyka-surface-raised transition-colors"
            >
              <p className="text-sm font-medium text-aistroyka-text-primary">
                {item.title}
              </p>
              {item.description && (
                <p className="mt-0.5 text-xs text-aistroyka-text-secondary">
                  {item.description}
                </p>
              )}
              <p className="mt-1 text-xs text-aistroyka-text-tertiary">
                {formatRelativeTime(item.occurredAt, locale, tDetail)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
