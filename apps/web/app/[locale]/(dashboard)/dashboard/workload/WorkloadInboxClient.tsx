"use client";

import { useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import {
  Badge,
  Skeleton,
  ErrorState,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from "@/components/ui";
import type { WorkloadInboxResult, WorkloadItem } from "@/lib/domain/workload/workload.types";
import { workloadPriorityBadgeClass } from "./statusBadgeStyles";
import { CanonSurface } from "@/components/canon/CanonSurface";
import {
  countWorkloadByPriority,
  filterWorkloadByPriority,
  parseWorkloadPriorityFilter,
  sortWorkloadByPriority,
  type WorkloadPriorityFilter,
} from "./workload-inbox.utils";
import {
  localizeWorkloadPriority,
  localizeWorkloadReason,
  localizeWorkloadTitle,
} from "./workload-copy";

async function fetchWorkload(audience: "manager" | "leadership"): Promise<WorkloadInboxResult> {
  const res = await fetch(`/api/v1/workload?audience=${audience}`, { credentials: "include" });
  if (!res.ok) {
    throw new Error("workload_load_failed");
  }
  const j = await res.json();
  return j.data;
}

function priBadge(p: string, tDetail: ReturnType<typeof useTranslations>) {
  return (
    <Badge className={workloadPriorityBadgeClass(p)}>
      {localizeWorkloadPriority(p, (key) => tDetail(key))}
    </Badge>
  );
}

export function WorkloadInboxClient({ skin = "default" }: { skin?: "default" | "canon" }) {
  const tDetail = useTranslations("dashboardDetail");
  const tCanon = useTranslations("canon");
  const isCanon = skin === "canon";
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const priorityFilter = parseWorkloadPriorityFilter(searchParams?.get("priority"));

  const mgr = useQuery({
    queryKey: ["workload", "manager"],
    queryFn: () => fetchWorkload("manager"),
  });
  const lead = useQuery({
    queryKey: ["workload", "leadership"],
    queryFn: () => fetchWorkload("leadership"),
  });

  const setPriority = useCallback(
    (value: WorkloadPriorityFilter) => {
      const next = new URLSearchParams(searchParams?.toString() ?? "");
      if (value === "all") next.delete("priority");
      else next.set("priority", value);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, pathname, router],
  );

  const managerSource = useMemo(
    () => sortWorkloadByPriority(mgr.data?.items ?? []),
    [mgr.data?.items],
  );
  const leadershipSource = useMemo(
    () => sortWorkloadByPriority(lead.data?.items ?? []),
    [lead.data?.items],
  );
  const combinedCounts = useMemo(
    () => countWorkloadByPriority([...managerSource, ...leadershipSource]),
    [managerSource, leadershipSource],
  );
  const managerItems = useMemo(
    () => filterWorkloadByPriority(managerSource, priorityFilter),
    [managerSource, priorityFilter],
  );
  const leadershipItems = useMemo(
    () => filterWorkloadByPriority(leadershipSource, priorityFilter),
    [leadershipSource, priorityFilter],
  );

  const loading = mgr.isPending || lead.isPending;
  const err = mgr.error ?? lead.error;

  if (err) {
    return (
      <ErrorState
        message={tDetail("failedLoadInbox")}
        onRetry={() => {
          mgr.refetch();
          lead.refetch();
        }}
      />
    );
  }

  if (loading) {
    return (
      <CanonSurface isCanon={isCanon} className="p-4">
        <Skeleton className="mb-4 h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </CanonSurface>
    );
  }

  const filterChips: Array<{ id: WorkloadPriorityFilter; label: string }> = [
    { id: "all", label: tDetail("all") },
    { id: "urgent", label: tDetail("urgent") },
    { id: "high", label: tDetail("high") },
    { id: "normal", label: tDetail("normal") },
  ];

  return (
    <div className="space-y-8">
      <CanonSurface isCanon={isCanon} contentClassName="p-4">
        <div
          role="group"
          aria-label={tDetail("workloadPriorityFilter")}
          className="flex flex-wrap items-center gap-2"
        >
          <span className="text-sm text-aistroyka-text-secondary">{tDetail("filter")}:</span>
          {filterChips.map((chip) => {
            const pressed = priorityFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={pressed}
                className={`min-h-aistroyka-touch rounded-[var(--aistroyka-radius-lg)] border px-3 text-aistroyka-caption font-medium ${
                  pressed
                    ? "border-aistroyka-accent bg-aistroyka-accent-light text-aistroyka-accent"
                    : "border-aistroyka-border-subtle text-aistroyka-text-tertiary hover:text-aistroyka-text-primary"
                }`}
                onClick={() => setPriority(chip.id)}
              >
                {chip.label}
                <span className="ml-1 tabular-nums text-aistroyka-text-tertiary">
                  ({combinedCounts[chip.id]})
                </span>
              </button>
            );
          })}
        </div>
      </CanonSurface>

      <section aria-label={tDetail("managerExecutionInbox")}>
        <h2 className="mb-2 text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">
          {tDetail("executionInbox")}
        </h2>
        <p className="mb-3 text-sm text-aistroyka-text-secondary">{tDetail("executionInboxHint")}</p>
        <WorkloadList
          items={managerItems}
          empty={tDetail("nothingNeedsAttentionFilter")}
          tDetail={tDetail}
          tCanon={tCanon}
          isCanon={isCanon}
        />
      </section>

      {leadershipItems.length > 0 ? (
        <section aria-label={tDetail("leadershipPortfolioSignals")}>
          <h2 className="mb-2 text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">
            {tDetail("portfolioCritical")}
          </h2>
          <p className="mb-3 text-sm text-aistroyka-text-secondary">
            {tDetail("criticalPortfolioStateHint")}
          </p>
          <WorkloadList
            items={leadershipItems}
            empty={tDetail("noCriticalPortfolioProjects")}
            tDetail={tDetail}
            tCanon={tCanon}
            isCanon={isCanon}
          />
        </section>
      ) : null}
    </div>
  );
}

function WorkloadList({
  items,
  empty,
  tDetail,
  tCanon,
  isCanon,
}: {
  items: WorkloadItem[];
  empty: string;
  tDetail: ReturnType<typeof useTranslations>;
  tCanon: ReturnType<typeof useTranslations>;
  isCanon: boolean;
}) {
  if (items.length === 0) {
    return (
      <CanonSurface isCanon={isCanon} contentClassName="p-4">
        <p className="text-sm text-aistroyka-text-tertiary">{empty}</p>
      </CanonSurface>
    );
  }

  return (
    <>
      {/* Phone density cards */}
      <ul className="space-y-2 sm:hidden">
        {items.map((w) => (
          <li key={w.id}>
            <CanonSurface isCanon={isCanon} contentClassName="space-y-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {priBadge(w.priority, tDetail)}
                <Link
                  href={w.action_url}
                  className="text-sm font-medium text-aistroyka-accent hover:underline"
                >
                  {tDetail("openArrow")}
                </Link>
              </div>
              <p className="font-medium text-aistroyka-text-primary">
                {localizeWorkloadTitle(w.title, (key, values) => tDetail(key, values))}
              </p>
              <p className="text-xs text-aistroyka-text-tertiary">
                {localizeWorkloadReason(
                  w.reason,
                  (key, values) => tDetail(key, values),
                  (key) => tCanon(key),
                )}
              </p>
              <p className="text-xs text-aistroyka-text-secondary">
                {w.project_name ?? "—"}
              </p>
            </CanonSurface>
          </li>
        ))}
      </ul>

      {/* Tablet/desktop table */}
      <div className="hidden sm:block">
        <CanonSurface isCanon={isCanon} contentClassName="overflow-hidden p-0">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{tDetail("priority")}</TableHeaderCell>
                <TableHeaderCell>{tDetail("item")}</TableHeaderCell>
                <TableHeaderCell>{tDetail("project")}</TableHeaderCell>
                <TableHeaderCell>{tDetail("action")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((w) => (
                <TableRow key={w.id}>
                  <TableCell>{priBadge(w.priority, tDetail)}</TableCell>
                  <TableCell>
                    <p className="font-medium text-aistroyka-text-primary">
                      {localizeWorkloadTitle(w.title, (key, values) => tDetail(key, values))}
                    </p>
                    <p className="mt-0.5 text-xs text-aistroyka-text-tertiary">
                      {localizeWorkloadReason(
                        w.reason,
                        (key, values) => tDetail(key, values),
                        (key) => tCanon(key),
                      )}
                    </p>
                  </TableCell>
                  <TableCell>{w.project_name ?? "—"}</TableCell>
                  <TableCell>
                    <Link
                      href={w.action_url}
                      className="text-sm font-medium text-aistroyka-accent hover:underline"
                    >
                      {tDetail("openArrow")}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CanonSurface>
      </div>
    </>
  );
}
