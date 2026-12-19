"use client";

import type { JobStatus } from "@/lib/types";
import { Badge } from "@/components/ui";
import { useTranslations } from "next-intl";
import { formatPortalStatus } from "@/lib/i18n/portal-status-labels";

const variantMap: Record<JobStatus, "neutral" | "warning" | "success" | "danger"> = {
  pending: "neutral",
  queued: "neutral",
  processing: "warning",
  completed: "success",
  failed: "danger",
};

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const tPortal = useTranslations("portalStatus");
  return <Badge variant={variantMap[status]}>{formatPortalStatus(status, "job", tPortal)}</Badge>;
}
