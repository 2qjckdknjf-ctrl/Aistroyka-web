"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  Skeleton,
  EmptyState,
  Badge,
  TablePagination,
  Button,
} from "@/components/ui";
import { FilterBar } from "@/components/cockpit/FilterBar";
import { useFilterParams } from "@/lib/cockpit/useFilterParams";
import { parseTablePagination } from "@/lib/cockpit/useTablePagination";
import { exportTableToCsv } from "@/lib/cockpit/csvExport";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";
import { actorDisplayLabel } from "@/lib/domain/team/tenant-actor-label";

interface DeviceRow {
  user_id: string;
  user_label?: string;
  device_id: string;
  platform: string;
  created_at: string;
  disabled_at: string | null;
}

export function DashboardDevicesClient({ skin = "default" }: { skin?: "default" | "canon" }) {
  const tDetail = useTranslations("dashboardDetail");
  const isCanon = skin === "canon";
  const DEVICE_PLATFORM_OPTIONS = [
    { value: "ios", label: tDetail("ios") },
    { value: "android", label: tDetail("android") },
    { value: "web", label: tDetail("web") },
  ];
  const { params, setParam } = useFilterParams();
  const [data, setData] = useState<DeviceRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);

  const { page, pageSize, offset, limit } = parseTablePagination(params);

  useEffect(() => {
    fetch("/api/v1/projects", { credentials: "include" })
      .then((res) => res.ok ? res.json() : Promise.resolve({ data: [] }))
      .then((json: { data?: { id: string; name: string }[] }) => setProjects(json.data ?? []))
      .catch(() => setProjects([]));
  }, []);

  useEffect(() => {
    setLoading(true);
    const sp = new URLSearchParams();
    sp.set("limit", String(limit));
    sp.set("offset", String(offset));
    // FilterBar uses param "status"; API expects query param "platform" (ios/android).
    if (params.status) sp.set("platform", params.status);
    if (params.from) sp.set("from", params.from);
    if (params.to) sp.set("to", params.to);
    fetch(`/api/v1/devices?${sp}`, { credentials: "include" })
      .then((res) => {
        if (!res.ok) throw new Error(res.statusText);
        return res.json();
      })
      .then((json: { data?: DeviceRow[]; total?: number }) => {
        setData(json.data ?? []);
        setTotal(json.total ?? 0);
        setError(null);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : tDetail("failedLoadDevices"));
        setData([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [page, pageSize, params.status, params.from, params.to]);

  const filterBar = (
    <div className="mb-4">
      <FilterBar
        projects={projects}
        workers={[]}
        showProject={false}
        showWorker={false}
        showDateRange={true}
        showStatus={true}
        statusOptions={DEVICE_PLATFORM_OPTIONS}
        showSearch={false}
        showSavedViews={false}
      />
    </div>
  );

  const exportCsv = () => {
    const headers = [tDetail("deviceId"), tDetail("platform"), tDetail("userId"), tDetail("created"), tDetail("disabled")];
    const rows = (data ?? []).map((r) => [
      r.device_id,
      r.platform,
      r.user_id,
      new Date(r.created_at).toISOString(),
      r.disabled_at ?? "",
    ]);
    exportTableToCsv(headers, rows, "devices.csv");
  };

  if (loading && !data) {
    return (
      <>
        {filterBar}
        {isCanon ? (
          <div className="canon-glass p-4"><Skeleton lines={5} /></div>
        ) : (
          <DashboardGlassCard><Skeleton lines={5} /></DashboardGlassCard>
        )}
      </>
    );
  }
  if (error) {
    return (
      <>
        {filterBar}
        {isCanon ? (
          <div className="canon-glass p-4 text-[var(--canon-text-secondary)]">{error}</div>
        ) : (
          <DashboardGlassCard><p className="text-aistroyka-text-secondary p-4">{error}</p></DashboardGlassCard>
        )}
      </>
    );
  }
  if (!data?.length && !loading && total === 0) {
    return (
      <>
        {filterBar}
        {isCanon ? (
          <div className="canon-glass p-8">
            <EmptyState
              icon={<span className="text-2xl">📱</span>}
              title={tDetail("noDevices")}
              subtitle={tDetail("registeredDevicesAppear")}
            />
          </div>
        ) : (
          <DashboardGlassCard>
            <EmptyState
              icon={<span className="text-2xl">📱</span>}
              title={tDetail("noDevices")}
              subtitle={tDetail("registeredDevicesAppear")}
            />
          </DashboardGlassCard>
        )}
      </>
    );
  }

  const tableSection = isCanon ? (
    <div className="canon-glass overflow-hidden">
      <div className="flex justify-end p-2">
        <button type="button" className="canon-ghost-btn !text-xs" onClick={exportCsv}>
          {tDetail("exportCsv")}
        </button>
      </div>
      <div className="canon-data-table-wrap">
        <table className="canon-data-table">
          <thead>
            <tr>
              <th>{tDetail("deviceId")}</th>
              <th>{tDetail("platform")}</th>
              <th className="canon-hide-mobile">{tDetail("owner")}</th>
              <th>{tDetail("health")}</th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((r) => (
              <tr key={`${r.user_id}-${r.device_id}`}>
                <td className="font-mono text-xs">{r.device_id.slice(0, 12)}…</td>
                <td>{r.platform}</td>
                <td className="canon-hide-mobile">
                  <Link href={`/dashboard/workers/${r.user_id}`} className="text-[var(--canon-cyan)] hover:underline">
                    {actorDisplayLabel(r.user_id, r.user_label)}
                  </Link>
                </td>
                <td>
                  {r.disabled_at ? (
                    <span className="canon-risk-badge canon-risk-badge--high">{tDetail("disabled")}</span>
                  ) : (
                    <span className="canon-risk-badge canon-risk-badge--low">{tDetail("active")}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TablePagination
        page={page}
        pageSize={pageSize}
        totalCount={total}
        onPageChange={(p) => setParam("page", String(p))}
      />
    </div>
  ) : (
    <DashboardGlassCard contentClassName="p-0 overflow-hidden">
      <div className="p-2 flex justify-end">
        <Button variant="secondary" onClick={exportCsv} className="text-sm">{tDetail("exportCsv")}</Button>
      </div>
      <Table aria-label={tDetail("devices")}>
        <TableHead>
          <TableRow>
            <TableHeaderCell>{tDetail("deviceId")}</TableHeaderCell>
            <TableHeaderCell>{tDetail("platform")}</TableHeaderCell>
            <TableHeaderCell>{tDetail("owner")}</TableHeaderCell>
            <TableHeaderCell>{tDetail("registered")}</TableHeaderCell>
            <TableHeaderCell>{tDetail("lastSeen")}</TableHeaderCell>
            <TableHeaderCell>{tDetail("health")}</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {(data ?? []).map((r) => (
            <TableRow key={`${r.user_id}-${r.device_id}`}>
              <TableCell><span className="font-mono text-sm" title={r.device_id}>{r.device_id.slice(0, 12)}…</span></TableCell>
              <TableCell>{r.platform}</TableCell>
              <TableCell>
                <Link href={`/dashboard/workers/${r.user_id}`} className="text-aistroyka-caption text-aistroyka-accent hover:underline" title={r.user_id}>{actorDisplayLabel(r.user_id, r.user_label)}</Link>
              </TableCell>
              <TableCell className="tabular-nums text-aistroyka-text-secondary">
                {new Date(r.created_at).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}
              </TableCell>
              <TableCell className="text-aistroyka-text-tertiary">—</TableCell>
              <TableCell>
                {r.disabled_at ? (
                  <Badge variant="danger">{tDetail("disabled")}</Badge>
                ) : (
                  <Badge variant="success">{tDetail("active")}</Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TablePagination
        page={page}
        pageSize={pageSize}
        totalCount={total}
        onPageChange={(p) => setParam("page", String(p))}
      />
    </DashboardGlassCard>
  );

  return (
    <>
      {filterBar}
      {tableSection}
    </>
  );
}
