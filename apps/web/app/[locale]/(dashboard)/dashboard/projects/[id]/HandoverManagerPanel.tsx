"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useState } from "react";
import { Button, Badge } from "@/components/ui";
import { handoverStatusBadgeClass } from "./statusBadgeStyles";
import { formatPortalStatus } from "@/lib/i18n/portal-status-labels";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";

type Blocker = {
  code: string;
  title: string;
  detail: string;
  count: number;
  href: string | null;
};

function localizeBlockerText(
  tPack: ReturnType<typeof useTranslations>,
  code: string,
  field: "title" | "detail",
  fallback: string
): string {
  const key = `readinessBlocker_${code}_${field}`;
  const translated = tPack(key);
  if (translated === key || translated === `handoverPack.${key}`) return fallback;
  return translated;
}

type ManagerPayload = {
  handover: { id: string; status: string; handover_notes: string | null; handed_over_at: string | null; completed_at: string | null };
  readiness: {
    ready: boolean;
    physicalReady?: boolean;
    outcome?: "READY" | "BLOCKED" | "UNKNOWN";
    checkedAt?: string;
    fingerprint?: string;
    blockers: Blocker[];
  };
};

async function fetchHandover(projectId: string): Promise<ManagerPayload> {
  const res = await fetch(`/api/v1/projects/${projectId}/handover`, { credentials: "include" });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? "Failed to load");
  }
  const j = await res.json();
  if (j.audience !== "manager") throw new Error("Manager access required");
  return j.data;
}

export function HandoverManagerPanel({ projectId }: { projectId: string }) {
  const tDetail = useTranslations("dashboardDetail");
  const tPortal = useTranslations("portalStatus");
  const tPack = useTranslations("handoverPack");
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");

  const q = useQuery({
    queryKey: ["project-handover", projectId],
    queryFn: () => fetchHandover(projectId),
  });

  const transition = useMutation({
    mutationFn: async (to_status: string) => {
      const current = q.data?.readiness;
      const body: Record<string, string | null> = {
        to_status,
        note: note.trim() || null,
      };
      // T11: bind transition to the readiness version the manager last loaded.
      if (current?.outcome && current.checkedAt) {
        body.expected_outcome = current.outcome;
        body.expected_checked_at = current.checkedAt;
        if (current.fingerprint) body.expected_fingerprint = current.fingerprint;
      }
      const res = await fetch(`/api/v1/projects/${projectId}/handover/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        if (res.status === 409) {
          await queryClient.invalidateQueries({ queryKey: ["project-handover", projectId] });
        }
        throw new Error((j as { error?: string }).error ?? "Transition failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-handover", projectId] });
      queryClient.invalidateQueries({ queryKey: ["stakeholder-activity", projectId] });
      queryClient.invalidateQueries({ queryKey: ["client-project-view", projectId] });
      setNote("");
    },
  });

  if (q.isPending) {
    return (
      <DashboardGlassCard className="border-l-4 border-l-aistroyka-success p-4">
        <p className="text-sm text-aistroyka-text-secondary">{tDetail("loadingHandover")}</p>
      </DashboardGlassCard>
    );
  }

  if (q.isError) {
    return (
      <DashboardGlassCard className="border-l-4 border-l-aistroyka-success p-4">
        <p className="text-sm text-aistroyka-error">{q.error instanceof Error ? q.error.message : tDetail("error")}</p>
      </DashboardGlassCard>
    );
  }

  const { handover, readiness } = q.data!;
  const localizeBlocker = (b: Blocker): Blocker => {
    const titleKey = `readinessBlocker_${b.code}_title`;
    const detailKey = `readinessBlocker_${b.code}_detail`;
    const titleT = tPack(titleKey);
    const detailT = tPack(detailKey);
    const titleMissing = titleT === titleKey || titleT === `handoverPack.${titleKey}`;
    const detailMissing = detailT === detailKey || detailT === `handoverPack.${detailKey}`;
    return {
      ...b,
      title: titleMissing ? b.title : titleT,
      detail: detailMissing ? b.detail : detailT,
    };
  };
  const blockers = readiness.blockers.map(localizeBlocker);
  const NEXT_LABEL: Record<string, string> = {
    in_progress: tDetail("markReadyForHandover"),
    handover_ready: tDetail("recordHandoverToClient"),
    handed_over: tDetail("markProjectCompleted"),
  };
  const nextStatus =
    handover.status === "in_progress"
      ? "handover_ready"
      : handover.status === "handover_ready"
        ? "handed_over"
        : handover.status === "handed_over"
          ? "completed"
          : null;

  return (
    <DashboardGlassCard className="border-l-4 border-l-aistroyka-success p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-aistroyka-caption font-semibold uppercase tracking-wide text-aistroyka-text-tertiary">
            {tDetail("handoverCompletion")}
          </h3>
          <p className="mt-1 text-sm text-aistroyka-text-secondary">
            {tDetail("handoverManagerHint")}
          </p>
        </div>
        <Badge className={handoverStatusBadgeClass(handover.status)}>{formatPortalStatus(handover.status, "handover", tPortal)}</Badge>
      </div>

      <p className="mt-3 text-sm">
        <Link href={`/dashboard/projects/${projectId}/handover/pack`} className="font-medium text-aistroyka-accent hover:underline">
          {tDetail("handoverPackPreviewLink")}
        </Link>
      </p>

      {readiness.outcome === "UNKNOWN" ? (
        <div className="mt-4 rounded-lg border border-aistroyka-warning/40 bg-aistroyka-warning/10 p-3">
          <p className="text-sm font-medium text-aistroyka-warning">{tDetail("handoverOutcomeUnknown")}</p>
          <p className="mt-1 text-sm text-aistroyka-text-secondary">{tDetail("handoverOutcomeUnknownHint")}</p>
        </div>
      ) : readiness.outcome === "READY" ? (
        <p className="mt-3 text-xs font-medium uppercase tracking-wide text-aistroyka-success">
          {tDetail("handoverOutcomeReady")}
        </p>
      ) : readiness.outcome === "BLOCKED" ? (
        <p className="mt-3 text-xs font-medium uppercase tracking-wide text-aistroyka-warning">
          {tDetail("handoverOutcomeBlocked")}
        </p>
      ) : null}

      {!readiness.ready ? (
        <div className="mt-4 rounded-lg border border-aistroyka-warning/40 bg-aistroyka-warning/10 p-3">
          <p className="text-sm font-medium text-aistroyka-warning">{tDetail("blockedResolveBeforeAdvancing")}</p>
          {readiness.physicalReady ? (
            <p className="mt-1 text-sm text-aistroyka-text-secondary">{tDetail("handoverPhysicalReadyNotAuthorized")}</p>
          ) : null}
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-aistroyka-text-secondary">
            {blockers.map((b) => (
              <li key={b.code}>
                <span className="font-medium text-aistroyka-text-primary">{localizeBlockerText(tPack, b.code, "title", b.title)}</span>
                {b.count > 1 ? ` (${b.count})` : ""} — {localizeBlockerText(tPack, b.code, "detail", b.detail)}
                {b.href ? (
                  <>
                    {" "}
                    <Link href={b.href} className="text-aistroyka-accent hover:underline">
                      {tDetail("open")}
                    </Link>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 text-sm text-aistroyka-success">{tDetail("noBlockingItemsForHandover")}</p>
      )}

      {(() => {
        const protocolBlockers = blockers.filter((b) => b.code.includes("protocol") || b.code.includes("act"));
        if (protocolBlockers.length === 0 && readiness.ready) return null;
        return (
          <div className="mt-4 rounded-lg border border-aistroyka-border-subtle p-3">
            <p className="text-sm font-medium text-aistroyka-text-primary">{tDetail("handoverProtocolChecklistTitle")}</p>
            <p className="mt-1 text-xs text-aistroyka-text-secondary">{tDetail("handoverProtocolChecklistHint")}</p>
            {protocolBlockers.length === 0 ? (
              <p className="mt-2 text-sm text-aistroyka-success">{tDetail("noBlockingItemsForHandover")}</p>
            ) : (
              <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-aistroyka-text-secondary">
                {protocolBlockers.map((b) => (
                  <li key={`proto-${b.code}`}>
                    <span className="font-medium text-aistroyka-text-primary">{localizeBlockerText(tPack, b.code, "title", b.title)}</span> — {localizeBlockerText(tPack, b.code, "detail", b.detail)}
                    {b.href ? (
                      <>
                        {" "}
                        <Link href={b.href} className="text-aistroyka-accent hover:underline">
                          {tDetail("open")}
                        </Link>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })()}

      {nextStatus ? (
        <div className="mt-4 space-y-2 rounded-lg border border-aistroyka-border-subtle p-3">
          {(nextStatus === "handed_over" || nextStatus === "completed") && (
            <div>
              <label className="text-xs font-medium text-aistroyka-text-secondary">{tDetail("noteOptionalSharedWithClient")}</label>
              <textarea
                className="mt-1 w-full rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={tDetail("shortSummaryForClientRecord")}
              />
            </div>
          )}
          <Button
            type="button"
            size="sm"
            disabled={transition.isPending || (!readiness.ready && (nextStatus === "handover_ready" || nextStatus === "handed_over"))}
            onClick={() => transition.mutate(nextStatus)}
          >
            {transition.isPending ? tDetail("applying") : NEXT_LABEL[handover.status] ?? tDetail("advance")}
          </Button>
          {transition.isError ? (
            <p className="text-sm text-aistroyka-error">
              {transition.error instanceof Error ? transition.error.message : tDetail("error")}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="mt-3 text-sm text-aistroyka-text-tertiary">{tDetail("projectMarkedCompleted")}</p>
      )}
    </DashboardGlassCard>
  );
}
