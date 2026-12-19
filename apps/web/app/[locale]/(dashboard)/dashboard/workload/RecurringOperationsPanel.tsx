"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Badge, Skeleton, ErrorState } from "@/components/ui";
import { recurringRuleStateBadgeClass } from "./statusBadgeStyles";
import { localizeRecurringCadence, localizeRecurringKind } from "./workload-copy";
import { CanonSurface } from "@/components/canon/CanonSurface";

type RuleRow = {
  id: string;
  rule_kind: string;
  cadence: string;
  cadence_days: number | null;
  active: boolean;
  last_fired_at: string | null;
  next_due_at: string | null;
};

async function fetchRules(): Promise<{ rules: RuleRow[]; canToggle: boolean }> {
  const res = await fetch("/api/v1/recurring-operations/rules", { credentials: "include" });
  if (!res.ok) {
    throw new Error("recurring_load_failed");
  }
  const j = await res.json();
  return j.data;
}

export function RecurringOperationsPanel({ skin = "default" }: { skin?: "default" | "canon" }) {
  const tDetail = useTranslations("dashboardDetail");
  const isCanon = skin === "canon";
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["recurring-operations", "rules"], queryFn: fetchRules });

  const toggle = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const res = await fetch(`/api/v1/recurring-operations/rules/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active }),
      });
      if (!res.ok) throw new Error("recurring_update_failed");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["recurring-operations", "rules"] }),
  });

  if (q.isPending) {
    return (
      <CanonSurface isCanon={isCanon} className="p-4">
        <Skeleton className="h-6 w-48 mb-3" />
        <Skeleton className="h-32 w-full" />
      </CanonSurface>
    );
  }

  if (q.isError) {
    return (
      <ErrorState
        message={tDetail("failedLoadInbox")}
        onRetry={() => q.refetch()}
      />
    );
  }

  const { rules, canToggle } = q.data ?? { rules: [], canToggle: false };

  return (
    <CanonSurface isCanon={isCanon} className="p-4 border border-aistroyka-border-subtle">
      <h2 className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">{tDetail("recurringOperations")}</h2>
      <p className="mt-1 text-sm text-aistroyka-text-secondary">
        {tDetail("recurringOperationsHint")}
      </p>
      {rules.length === 0 ? (
        <p className="mt-3 text-sm text-aistroyka-text-tertiary">
          {tDetail("noRulesYet")}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rules.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded border border-aistroyka-border-subtle p-3 text-sm"
            >
              <div>
                <p className="font-medium text-aistroyka-text-primary">
                  {localizeRecurringKind(r.rule_kind, (key) => tDetail(key))}
                </p>
                <p className="text-aistroyka-text-tertiary text-xs mt-0.5">
                  {tDetail("cadence")}{" "}
                  {localizeRecurringCadence(r.cadence, r.cadence_days, (key, values) =>
                    tDetail(key, values),
                  )}{" "}
                  · {tDetail("lastFired")} {r.last_fired_at ? r.last_fired_at.slice(0, 16) : "—"} · {tDetail("nextDue")}{" "}
                  {r.next_due_at ? r.next_due_at.slice(0, 16) : "—"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {r.active ? (
                  <Badge className={recurringRuleStateBadgeClass(true)}>{tDetail("active")}</Badge>
                ) : (
                  <Badge className={recurringRuleStateBadgeClass(false)}>{tDetail("off")}</Badge>
                )}
                {canToggle ? (
                  <button
                    type="button"
                    className="rounded border border-aistroyka-border-subtle px-2 py-1 text-xs font-medium hover:bg-aistroyka-surface-raised"
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate({ id: r.id, active: !r.active })}
                  >
                    {r.active ? tDetail("turnOff") : tDetail("turnOn")}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {toggle.isError ? (
        <p className="mt-3 text-sm text-aistroyka-error" role="status">
          {tDetail("updateFailed")}
        </p>
      ) : null}
    </CanonSurface>
  );
}
