"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatLocaleDateTime, formatLocaleNumber } from "@/lib/i18n/format-locale";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Skeleton, EmptyState, Button, Input } from "@/components/ui";
import { CustomerEstimatesManagerPanel } from "./CustomerEstimatesManagerPanel";
import { CanonSurface } from "@/components/canon/CanonSurface";

interface BudgetSummary {
  planned_total: number;
  actual_total: number;
  variance_amount: number;
  currency: string;
  over_budget: boolean;
  item_count: number;
}

interface EstimateResult {
  id: string;
  source_type: string;
  work_categories: string[] | null;
  rough_range_min: number | null;
  rough_range_max: number | null;
  currency_hint: string | null;
  confidence: string;
  missing_data_reasons: string[] | null;
  assumption_notes: string | null;
  status: string;
  created_at: string;
}

interface SourceDocument {
  id: string;
  title: string;
  type: string;
  status: string;
}

interface EstimateSummary {
  project_id: string;
  tenant_id: string;
  budget_summary: BudgetSummary | null;
  latest_estimate_result: EstimateResult | null;
  estimate_results: EstimateResult[];
  source_documents: SourceDocument[];
}

async function fetchEstimateSummary(projectId: string): Promise<EstimateSummary> {
  const res = await fetch(`/api/v1/projects/${projectId}/estimate`, { credentials: "include" });
  if (!res.ok) throw new Error("FAILED_LOAD_ESTIMATE_SUMMARY");
  const json = await res.json();
  return json.data;
}

async function runEstimateFromImage(
  projectId: string,
  imageUrl: string
): Promise<{ result: EstimateResult; summary: EstimateSummary }> {
  const res = await fetch(`/api/v1/projects/${projectId}/estimate/from-image`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ image_url: imageUrl }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error((json as { error?: string }).error ?? "ESTIMATE_FAILED");
  return json.data;
}

function formatEstimateError(message: string, tDetail: (key: string) => string): string {
  switch (message) {
    case "FAILED_LOAD_ESTIMATE_SUMMARY":
      return tDetail("failedLoadEstimateSummary");
    case "ESTIMATE_FAILED":
      return tDetail("estimateFailed");
    default:
      return message;
  }
}

export function ProjectEstimatePanel({
  projectId,
  skin = "default",
}: {
  projectId: string;
  skin?: "default" | "canon";
}) {
  const tDetail = useTranslations("dashboardDetail");
  const locale = useLocale();
  const isCanon = skin === "canon";
  const queryClient = useQueryClient();
  const [imageUrl, setImageUrl] = useState("");

  const { data: summary, isPending, isError, error } = useQuery({
    queryKey: ["project-estimate", projectId],
    queryFn: () => fetchEstimateSummary(projectId),
    enabled: !!projectId,
  });

  const fromImageMutation = useMutation({
    mutationFn: () => runEstimateFromImage(projectId, imageUrl),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-estimate", projectId] });
      setImageUrl("");
    },
  });

  if (isPending && !summary) {
    return (
      <div className="p-4">
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-4">
        <p className="text-aistroyka-text-secondary">
          {error instanceof Error
            ? formatEstimateError(error.message, tDetail)
            : tDetail("failedLoadCostIntelligence")}
        </p>
      </div>
    );
  }

  const budget = summary?.budget_summary ?? null;
  const latest = summary?.latest_estimate_result ?? null;
  const docs = summary?.source_documents ?? [];

  return (
    <div className="p-4 space-y-6">
      <CustomerEstimatesManagerPanel projectId={projectId} />
      <p className="text-aistroyka-text-secondary text-sm">
        {tDetail("roughCostIntelligenceHint")}
      </p>

      {budget && (
        <CanonSurface isCanon={isCanon} className="border-l-4 border-l-aistroyka-info">
          <h3 className="font-medium text-aistroyka-text-primary">{tDetail("recordedBudget")}</h3>
          <p className="text-aistroyka-caption text-aistroyka-text-tertiary mt-1">
            {tDetail("fromCostItemsPlannedVsActual")}
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <span>
              {tDetail("planned")}: {formatLocaleNumber(budget.planned_total, locale)} {budget.currency}
            </span>
            <span>
              {tDetail("actual")}: {formatLocaleNumber(budget.actual_total, locale)} {budget.currency}
            </span>
            {budget.variance_amount !== 0 && (
              <span>
                {tDetail("variance")}: {budget.variance_amount > 0 ? "+" : ""}
                {formatLocaleNumber(budget.variance_amount, locale)} {budget.currency}
              </span>
            )}
            <span>{budget.over_budget ? tDetail("overBudget") : tDetail("onBudget")}</span>
          </div>
        </CanonSurface>
      )}

      {!budget && (
        <CanonSurface isCanon={isCanon} className="border-l-4 border-l-aistroyka-warning">
          <p className="text-aistroyka-text-secondary">
            {tDetail("noRecordedBudgetYetHint")}
          </p>
        </CanonSurface>
      )}

      {latest && (
        <CanonSurface isCanon={isCanon} className="border-l-4 border-l-aistroyka-accent">
          <h3 className="font-medium text-aistroyka-text-primary">{tDetail("latestEstimateAi")}</h3>
          <p className="text-aistroyka-caption text-aistroyka-text-tertiary mt-1">
            {tDetail("source")}: {latest.source_type}
            {latest.created_at && (
              <> · {formatLocaleDateTime(latest.created_at, locale)}</>
            )}
          </p>
          <div className="mt-2 space-y-1">
            {latest.rough_range_min != null && latest.rough_range_max != null && (
              <p>
                {tDetail("roughRange")}: {formatLocaleNumber(latest.rough_range_min, locale)} –{" "}
                {formatLocaleNumber(latest.rough_range_max, locale)}{" "}
                {latest.currency_hint ?? ""}
              </p>
            )}
            <p>
              {tDetail("confidence")}: <strong>{latest.confidence}</strong>
            </p>
            {latest.work_categories?.length ? (
              <p>{tDetail("workCategories")}: {latest.work_categories.join(", ")}</p>
            ) : null}
            {latest.missing_data_reasons?.length ? (
              <p className="text-aistroyka-text-secondary text-sm">
                {tDetail("missingOrUncertain")}: {latest.missing_data_reasons.join("; ")}
              </p>
            ) : null}
            {latest.assumption_notes && (
              <p className="text-aistroyka-text-secondary text-sm">
                {tDetail("assumptions")}: {latest.assumption_notes}
              </p>
            )}
          </div>
        </CanonSurface>
      )}

      {!latest && summary?.estimate_results?.length === 0 && (
        <CanonSurface isCanon={isCanon}>
          <EmptyState
            icon={<span className="text-2xl">📐</span>}
            title={tDetail("noAiEstimateYet")}
            subtitle={tDetail("pasteImageUrlHint")}
          />
        </CanonSurface>
      )}

      <CanonSurface isCanon={isCanon}>
        <h3 className="font-medium text-aistroyka-text-primary">{tDetail("estimateFromImage")}</h3>
        <p className="text-aistroyka-caption text-aistroyka-text-tertiary mt-1">
          {tDetail("publicImageUrlHint")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Input
            type="url"
            placeholder={tDetail("httpsPlaceholder")}
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="min-w-[280px]"
            aria-label={tDetail("imageUrl")}
          />
          <Button
            onClick={() => fromImageMutation.mutate()}
            disabled={!imageUrl.trim() || fromImageMutation.isPending}
          >
            {fromImageMutation.isPending ? tDetail("running") : tDetail("runCostEstimate")}
          </Button>
        </div>
        {fromImageMutation.isError && (
          <p className="mt-2 text-sm text-aistroyka-error">
            {fromImageMutation.error instanceof Error
              ? formatEstimateError(fromImageMutation.error.message, tDetail)
              : tDetail("estimateFailed")}
          </p>
        )}
      </CanonSurface>

      {docs.length > 0 && (
        <CanonSurface isCanon={isCanon}>
          <h3 className="font-medium text-aistroyka-text-primary">{tDetail("sourceDocuments")}</h3>
          <p className="text-aistroyka-caption text-aistroyka-text-tertiary mt-1">
            {tDetail("sourceDocumentsHint")}
          </p>
          <ul className="mt-2 list-disc list-inside text-sm text-aistroyka-text-secondary">
            {docs.map((d) => (
              <li key={d.id}>
                {d.title} ({d.type}, {d.status})
              </li>
            ))}
          </ul>
        </CanonSurface>
      )}
    </div>
  );
}
