"use client";

import { useState, useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import { translateApiError } from "@/lib/i18n/api-error-messages";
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
  TablePagination,
} from "@/components/ui";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";
import { FilterBar } from "@/components/cockpit/FilterBar";
import { useFilterParams } from "@/lib/cockpit/useFilterParams";
import { parseTablePagination } from "@/lib/cockpit/useTablePagination";
import { exportTableToCsv } from "@/lib/cockpit/csvExport";

interface ProjectRow {
  id: string;
  name: string;
  created_at?: string;
}

export function DashboardProjectsListClient() {
  const tDetail = useTranslations("dashboardDetail");
  const tErr = useTranslations("apiErrors");
  const { params, setParam } = useFilterParams();
  const [data, setData] = useState<ProjectRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/projects", { credentials: "include" })
      .then((res) => {
        if (!res.ok) throw new Error(res.statusText);
        return res.json();
      })
      .then((json: { data?: ProjectRow[] }) => {
        setData(json.data ?? []);
        setError(null);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Failed to load");
        setData([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const list = data ?? [];
    const q = params.q.trim().toLowerCase();
    const pid = params.project_id;
    return list.filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q)) &&
        (!pid || p.id === pid)
    );
  }, [data, params.q, params.project_id]);

  const { page, pageSize, offset } = parseTablePagination(params);
  const totalCount = filtered.length;
  const pageData = filtered.slice(offset, offset + pageSize);

  const handlePageChange = (p: number) => setParam("page", String(p));
  const handlePageSizeChange = (s: number) => {
    setParam("pageSize", String(s));
    setParam("page", "1");
  };

  const handleExportCsv = () => {
    const headers = ["ID", "Name", "Created"];
    const rows = pageData.map((p) => [
      p.id,
      p.name,
      p.created_at ? new Date(p.created_at).toISOString().slice(0, 10) : "",
    ]);
    exportTableToCsv(headers, rows, `projects-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  if (loading && !data) {
    return (
      <DashboardGlassCard>
        <Skeleton lines={5} />
      </DashboardGlassCard>
    );
  }

  if (error) {
    return (
      <DashboardGlassCard>
        <p className="text-aistroyka-text-secondary">{translateApiError(error, tErr)}</p>
      </DashboardGlassCard>
    );
  }

  const projects = (data ?? []).map((p) => ({ id: p.id, name: p.name }));

  return (
    <>
      <div className="mb-4">
        <FilterBar
          projects={projects}
          showWorker={false}
          showStatus={false}
          showSavedViews={true}
        />
      </div>
      <DashboardGlassCard contentClassName="p-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-aistroyka-border-subtle px-4 py-3">
          <h2 className="text-aistroyka-headline font-semibold text-aistroyka-text-primary">{tDetail("projects")}</h2>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={pageData.length === 0}
            className="rounded-[var(--aistroyka-radius-md)] border border-aistroyka-border-subtle bg-aistroyka-surface-raised px-3 py-1.5 text-aistroyka-caption font-medium text-aistroyka-text-primary hover:bg-aistroyka-surface focus:outline-none focus:ring-2 focus:ring-aistroyka-accent disabled:opacity-50"
          >
            {tDetail("exportCsv")}
          </button>
        </div>
        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={<span className="text-2xl">📁</span>}
              title={data?.length ? tDetail("noMatchingProjects") : tDetail("noProjectsYet")}
              subtitle={data?.length ? tDetail("adjustFiltersOrSearch") : tDetail("createProjectToStart")}
              action={
                !data?.length ? (
                  <Link
                    href="/projects/new"
                    className="inline-flex items-center rounded-[var(--aistroyka-radius-md)] bg-aistroyka-accent px-3 py-2 text-aistroyka-subheadline font-medium text-aistroyka-text-on-branded hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-aistroyka-accent focus:ring-offset-2"
                  >
                    {tDetail("create")}
                  </Link>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <Table aria-label={tDetail("projects")}>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>{tDetail("name")}</TableHeaderCell>
                  <TableHeaderCell>{tDetail("created")}</TableHeaderCell>
                  <TableHeaderCell>{tDetail("action")}</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {pageData.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-aistroyka-text-secondary tabular-nums">
                      {p.created_at
                        ? new Date(p.created_at).toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/dashboard/projects/${p.id}`}
                        className="font-medium text-aistroyka-accent hover:underline focus:outline-none focus:ring-2 focus:ring-aistroyka-accent focus:ring-offset-2 rounded"
                      >
                        {tDetail("open")}
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              page={page}
              pageSize={pageSize}
              totalCount={totalCount}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
              pageSizeOptions={[10, 25, 50, 100]}
            />
          </>
        )}
      </DashboardGlassCard>
    </>
  );
}
