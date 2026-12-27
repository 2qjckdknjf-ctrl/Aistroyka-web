"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@/i18n/navigation";
import { Button, Badge, Table, TableHead, TableBody, TableRow, TableHeaderCell, TableCell } from "@/components/ui";
import { blockingBadgeClass, defectStatusBadgeClass } from "./statusBadgeStyles";
import { formatPortalStatus } from "@/lib/i18n/portal-status-labels";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";

type Row = {
  id: string;
  title: string;
  status: string;
  is_blocking: boolean;
  due_date: string | null;
  severity: string | null;
  updated_at: string;
};

const SEVERITIES = ["low", "medium", "high", "critical"] as const;

async function fetchList(projectId: string): Promise<Row[]> {
  const res = await fetch(`/api/v1/projects/${projectId}/defects`, { credentials: "include" });
  if (!res.ok) throw new Error("Failed to load");
  const j = await res.json();
  return j.data ?? [];
}

export function DefectsProjectTab({ projectId }: { projectId: string }) {
  const tDetail = useTranslations("dashboardDetail");
  const tPortal = useTranslations("portalStatus");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [blocking, setBlocking] = useState(false);
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number] | "">("");

  const listQuery = useQuery({
    queryKey: ["project-defects", projectId],
    queryFn: () => fetchList(projectId),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/v1/projects/${projectId}/defects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          is_blocking: blocking,
          initial_status: "open",
          severity: severity || null,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Create failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-defects", projectId] });
      queryClient.invalidateQueries({ queryKey: ["stakeholder-activity", projectId] });
      setTitle("");
      setDescription("");
      setBlocking(false);
      setSeverity("");
      setOpen(false);
    },
  });

  if (listQuery.isError) {
    return <p className="p-4 text-sm text-aistroyka-error">{(listQuery.error as Error).message}</p>;
  }

  const rows = listQuery.data ?? [];

  return (
    <div className="space-y-4 p-4">
      <p className="text-sm text-aistroyka-text-secondary">
        {tDetail("defectsProjectHint")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={() => setOpen((o) => !o)}>
          {open ? tDetail("close") : tDetail("addItem")}
        </Button>
      </div>
      {open ? (
        <DashboardGlassCard className="p-3 space-y-2">
          <input
            className="w-full rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
            placeholder={tDetail("title")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            className="w-full rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
            rows={2}
            placeholder={tDetail("description")}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={blocking} onChange={(e) => setBlocking(e.target.checked)} />
            {tDetail("blocksHandoverUntilResolved")}
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-aistroyka-text-secondary">{tDetail("defectSeverity")}</span>
            <select
              className="w-full rounded border border-aistroyka-border-subtle bg-aistroyka-bg-elevated p-2 text-sm"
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
          <Button type="button" size="sm" disabled={!title.trim() || createMutation.isPending} onClick={() => createMutation.mutate()}>
            {createMutation.isPending ? tDetail("saving") : tDetail("create")}
          </Button>
        </DashboardGlassCard>
      ) : null}

      {listQuery.isPending ? <p className="text-sm text-aistroyka-text-secondary">{tDetail("loading")}</p> : null}

      <Table>
        <TableHead>
          <TableRow>
            <TableHeaderCell>{tDetail("title")}</TableHeaderCell>
            <TableHeaderCell>{tDetail("status")}</TableHeaderCell>
            <TableHeaderCell>{tDetail("blocking")}</TableHeaderCell>
            <TableHeaderCell>{tDetail("defectSeverity")}</TableHeaderCell>
            <TableHeaderCell>{tDetail("due")}</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell>
                <Link href={`/dashboard/projects/${projectId}/defects/${r.id}`} className="font-medium text-aistroyka-accent hover:underline">
                  {r.title}
                </Link>
              </TableCell>
              <TableCell>
                <Badge className={defectStatusBadgeClass(r.status)}>{formatPortalStatus(r.status, "defect", tPortal)}</Badge>
              </TableCell>
              <TableCell>
                {r.is_blocking ? <Badge className={blockingBadgeClass}>{tDetail("blocking")}</Badge> : <span>{tDetail("no")}</span>}
              </TableCell>
              <TableCell>
                {r.severity ? tDetail(`defectSeverity_${r.severity}`) : tDetail("defectSeverityUnset")}
              </TableCell>
              <TableCell>{r.due_date ? new Date(r.due_date).toLocaleDateString() : "—"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {rows.length === 0 && !listQuery.isPending ? (
        <p className="text-sm text-aistroyka-text-secondary">{tDetail("noPunchListItemsYet")}</p>
      ) : null}
    </div>
  );
}
