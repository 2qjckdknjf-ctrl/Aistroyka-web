"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@/i18n/navigation";
import { Button, Badge, Skeleton, EmptyState } from "@/components/ui";
import { defectStatusBadgeClass } from "../../statusBadgeStyles";
import { formatPortalStatus } from "@/lib/i18n/portal-status-labels";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";
import { actorDisplayLabel } from "@/lib/domain/team/tenant-actor-label";

type Event = {
  id: string;
  from_status: string | null;
  to_status: string;
  actor_user_id: string;
  actor_label?: string;
  note: string | null;
  created_at: string;
};

type Detail = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  severity: string | null;
  is_blocking: boolean;
  assigned_to: string | null;
  due_date: string | null;
  resolution_note: string | null;
  resolved_at: string | null;
  linked_milestone_id: string | null;
  linked_document_id: string | null;
  linked_discussion_id: string | null;
  linked_request_id: string | null;
  created_by: string;
  created_by_label?: string | null;
  events: Event[];
};

const NEXT: Record<string, string[]> = {
  open: ["in_progress", "closed"],
  in_progress: ["ready_for_verification", "open", "closed"],
  ready_for_verification: ["resolved", "in_progress"],
  resolved: ["closed"],
  closed: ["open"],
};

const EARLY_CLOSE_BASES = ["cancelled", "duplicate", "permitted_deviation"] as const;
const SEVERITIES = ["low", "medium", "high", "critical"] as const;

async function fetchDetail(projectId: string, defectId: string): Promise<Detail> {
  const res = await fetch(`/api/v1/projects/${projectId}/defects/${defectId}`, { credentials: "include" });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? "Failed to load");
  }
  const j = await res.json();
  if (j.audience !== "manager") throw new Error("Manager access required");
  return j.data;
}

export function ManagerDefectDetailClient({ projectId, defectId }: { projectId: string; defectId: string }) {
  const tDetail = useTranslations("dashboardDetail");
  const tPortal = useTranslations("portalStatus");
  const queryClient = useQueryClient();
  const [toStatus, setToStatus] = useState("");
  const [note, setNote] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");
  const [closureBasis, setClosureBasis] = useState<(typeof EARLY_CLOSE_BASES)[number]>("cancelled");
  const [duplicateOf, setDuplicateOf] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [blocking, setBlocking] = useState(false);
  const [due, setDue] = useState("");
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number] | "">("");

  const q = useQuery({
    queryKey: ["project-defect", projectId, defectId],
    queryFn: () => fetchDetail(projectId, defectId),
  });

  const d = q.data;
  useEffect(() => {
    if (!d) return;
    setTitle(d.title);
    setDescription(d.description ?? "");
    setBlocking(d.is_blocking);
    setDue(d.due_date ? d.due_date.slice(0, 10) : "");
    setSeverity(
      d.severity === "low" || d.severity === "medium" || d.severity === "high" || d.severity === "critical"
        ? d.severity
        : ""
    );
    const opts = (NEXT[d.status] ?? []).filter((s) => {
      if (
        d.severity === "critical" &&
        s === "closed" &&
        (d.status === "open" || d.status === "in_progress")
      ) {
        return false;
      }
      return true;
    });
    setToStatus(opts[0] ?? "");
  }, [d]);

  const patchMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/v1/projects/${projectId}/defects/${defectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          is_blocking: blocking,
          due_date: due.trim() || null,
          severity: severity || null,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Save failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-defect", projectId, defectId] });
      queryClient.invalidateQueries({ queryKey: ["project-defects", projectId] });
    },
  });

  const transitionMutation = useMutation({
    mutationFn: async () => {
      const currentStatus = q.data?.status ?? "";
      const body: Record<string, string | null> = { to_status: toStatus, note: note.trim() || null };
      if (toStatus === "resolved") body.resolution_note = resolutionNote.trim() || "";
      const earlyClose =
        toStatus === "closed" && (currentStatus === "open" || currentStatus === "in_progress");
      if (earlyClose) {
        body.closure_basis = closureBasis;
        body.resolution_note = resolutionNote.trim() || note.trim() || "";
        if (closureBasis === "duplicate") {
          body.duplicate_of = duplicateOf.trim() || null;
        }
      }
      if (toStatus === "closed" && currentStatus === "resolved") {
        body.closure_basis = "verified_fix";
      }
      const res = await fetch(`/api/v1/projects/${projectId}/defects/${defectId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Transition failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-defect", projectId, defectId] });
      queryClient.invalidateQueries({ queryKey: ["project-defects", projectId] });
      queryClient.invalidateQueries({ queryKey: ["stakeholder-activity", projectId] });
      queryClient.invalidateQueries({ queryKey: ["project-handover", projectId] });
      setNote("");
      setResolutionNote("");
      setDuplicateOf("");
    },
  });

  if (q.isPending) {
    return (
      <DashboardGlassCard>
        <Skeleton className="h-40" />
      </DashboardGlassCard>
    );
  }

  if (q.isError) {
    return (
      <DashboardGlassCard>
        <EmptyState
          icon={<span className="text-2xl">📌</span>}
          title={tDetail("defectUnavailable")}
          subtitle={q.error instanceof Error ? q.error.message : ""}
        />
      </DashboardGlassCard>
    );
  }

  const row = q.data!;
  const criticalNoEarlyClose = row.severity === "critical";
  const options = (NEXT[row.status] ?? []).filter((s) => {
    if (criticalNoEarlyClose && s === "closed" && (row.status === "open" || row.status === "in_progress")) {
      return false;
    }
    return true;
  });
  const editable = row.status !== "closed";
  const earlyCloseSelected =
    toStatus === "closed" && (row.status === "open" || row.status === "in_progress");
  const reopenSelected = row.status === "closed" && toStatus === "open";
  const transitionBlocked =
    !toStatus ||
    transitionMutation.isPending ||
    (toStatus === "resolved" && !resolutionNote.trim()) ||
    (earlyCloseSelected && !(resolutionNote.trim() || note.trim())) ||
    (earlyCloseSelected && closureBasis === "duplicate" && !duplicateOf.trim()) ||
    (reopenSelected && !note.trim());

  return (
    <div className="space-y-6">
      <Link href={`/dashboard/projects/${projectId}?tab=defects`} className="text-aistroyka-accent hover:underline text-sm">
        {tDetail("backToPunchList")}
      </Link>
      <DashboardGlassCard className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="text-aistroyka-title3 font-semibold">{row.title}</h1>
          <Badge className={defectStatusBadgeClass(row.status)}>{formatPortalStatus(row.status, "defect", tPortal)}</Badge>
        </div>
        <p className="mt-1 text-xs text-aistroyka-text-tertiary">
          {tDetail("createdBy")} {actorDisplayLabel(row.created_by, row.created_by_label)} {row.is_blocking ? `· ${tDetail("blockingHandover")}` : ""}
          {row.severity ? ` · ${tDetail(`defectSeverity_${row.severity}`)}` : ""}
        </p>
      </DashboardGlassCard>

      {editable ? (
        <DashboardGlassCard className="p-4 space-y-3">
          <h2 className="font-semibold">{tDetail("edit")}</h2>
          <input
            className="w-full rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            className="w-full rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={blocking} onChange={(e) => setBlocking(e.target.checked)} />
            {tDetail("blocksHandover")}
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-aistroyka-text-secondary">{tDetail("defectSeverity")}</span>
            <select
              className="w-full max-w-md rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as (typeof SEVERITIES)[number] | "")}
            >
              <option value="">{tDetail("defectSeverityUnset")}</option>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {tDetail(`defectSeverity_${s}`)}
                </option>
              ))}
            </select>
          </label>
          <input
            type="date"
            className="rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
          <Button type="button" size="sm" onClick={() => patchMutation.mutate()} disabled={patchMutation.isPending}>
            {tDetail("save")}
          </Button>
        </DashboardGlassCard>
      ) : (
        <DashboardGlassCard className="p-4">
          {row.description ? <p className="text-sm whitespace-pre-wrap">{row.description}</p> : null}
          {row.resolution_note ? (
            <p className="mt-2 text-sm">
              <span className="font-medium">{tDetail("resolution")}:</span> {row.resolution_note}
            </p>
          ) : null}
        </DashboardGlassCard>
      )}

      {options.length > 0 ? (
        <DashboardGlassCard className="p-4 space-y-3">
          <h2 className="font-semibold">{tDetail("transition")}</h2>
          <select
            className="w-full max-w-md rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
            value={toStatus}
            onChange={(e) => setToStatus(e.target.value)}
          >
            {options.map((s) => (
              <option key={s} value={s}>
                {formatPortalStatus(s, "defect", tPortal)}
              </option>
            ))}
          </select>
          {earlyCloseSelected ? (
            <>
              <select
                className="w-full max-w-md rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
                value={closureBasis}
                onChange={(e) => setClosureBasis(e.target.value as (typeof EARLY_CLOSE_BASES)[number])}
              >
                {EARLY_CLOSE_BASES.map((b) => (
                  <option key={b} value={b}>
                    {tDetail(`defectClosureBasis_${b}` as "defectClosureBasis_cancelled")}
                  </option>
                ))}
              </select>
              {closureBasis === "duplicate" ? (
                <input
                  className="w-full max-w-md rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
                  placeholder={tDetail("defectDuplicateOfRequired")}
                  value={duplicateOf}
                  onChange={(e) => setDuplicateOf(e.target.value)}
                />
              ) : null}
            </>
          ) : null}
          {toStatus === "resolved" || earlyCloseSelected ? (
            <textarea
              className="w-full rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
              rows={2}
              placeholder={
                earlyCloseSelected ? tDetail("defectClosureReasonRequired") : tDetail("resolutionNoteRequired")
              }
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
            />
          ) : null}
          <input
            className="w-full rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
            placeholder={reopenSelected ? tDetail("defectReopenNoteRequired") : tDetail("internalNoteOptional")}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            type="button"
            size="sm"
            disabled={transitionBlocked}
            onClick={() => transitionMutation.mutate()}
          >
            {transitionMutation.isPending ? tDetail("applying") : tDetail("apply")}
          </Button>
        </DashboardGlassCard>
      ) : null}

      <DashboardGlassCard className="p-4">
        <h2 className="font-semibold">{tDetail("history")}</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {row.events.map((e) => (
            <li key={e.id} className="rounded border border-aistroyka-border-subtle p-2">
              <span className="text-xs text-aistroyka-text-tertiary">
                {e.from_status ?? "—"} → {e.to_status} · {actorDisplayLabel(e.actor_user_id, e.actor_label)} · {new Date(e.created_at).toLocaleString()}
              </span>
              {e.note ? <p className="mt-1">{e.note}</p> : null}
            </li>
          ))}
        </ul>
      </DashboardGlassCard>
    </div>
  );
}
