"use client";

import { useState, useEffect, useMemo } from "react";
import { useRequestById } from "@/src/features/admin/ai/api/useRequestById";
import { QueryBoundary } from "@/lib/query/render";
import { DashboardGlassCard } from "@/components/dashboard/DashboardGlassCard";
import { resolveClientLocale, type UiLocale } from "@/lib/i18n/client-locale";
import {
  adminAiRequestExplorerBoolean,
  adminAiRequestExplorerText,
} from "@/lib/i18n/admin-ai-request-explorer-copy";

const DEBOUNCE_MS = 300;

export function AdminAiRequestsClient() {
  const [locale, setLocale] = useState<UiLocale>("ru");
  const [input, setInput] = useState("");
  const [requestId, setRequestId] = useState<string | null>(null);
  const t = (key: Parameters<typeof adminAiRequestExplorerText>[0]) =>
    adminAiRequestExplorerText(key, locale);

  useEffect(() => {
    setLocale(resolveClientLocale());
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = input.trim();
      setRequestId(trimmed || null);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  const query = useRequestById(requestId, null);
  const lookupHint = useMemo(() => t("enterRequestIdToLookup"), [locale]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="request-id" className="text-aistroyka-subheadline text-aistroyka-text-secondary">
          {t("requestId")}
        </label>
        <input
          id="request-id"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("pasteRequestIdHint")}
          className="min-w-[240px] rounded border border-aistroyka-border-subtle bg-aistroyka-surface-raised px-3 py-2 font-mono text-aistroyka-subheadline"
        />
      </div>

      {requestId ? (
        <QueryBoundary
          query={query}
          emptyCondition={(d) => d == null}
          emptyTitle={t("noDataForRequest")}
          emptySubtitle={t("checkIdOrTryAnother")}
        >
          {(data) => (
            <div className="space-y-4">
              {data.llm ? (
                <DashboardGlassCard>
                  <h2 className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">{t("llmLog")}</h2>
                  <dl className="mt-2 grid gap-1 text-aistroyka-caption sm:grid-cols-2">
                    <dt className="text-aistroyka-text-tertiary">{t("mode")}</dt>
                    <dd>{data.llm.mode}</dd>
                    <dt className="text-aistroyka-text-tertiary">{t("totalMs")}</dt>
                    <dd>{data.llm.total_ms ?? data.llm.latency_ms ?? "—"}</dd>
                    <dt className="text-aistroyka-text-tertiary">{t("tokensUsed")}</dt>
                    <dd>{data.llm.tokens_used}</dd>
                    <dt className="text-aistroyka-text-tertiary">{t("fallbackReason")}</dt>
                    <dd>{data.llm.fallback_reason ?? "—"}</dd>
                    <dt className="text-aistroyka-text-tertiary">{t("errorCategory")}</dt>
                    <dd>{data.llm.error_category ?? "—"}</dd>
                    <dt className="text-aistroyka-text-tertiary">{t("groundednessPassed")}</dt>
                    <dd>{adminAiRequestExplorerBoolean(data.llm.groundedness_passed, locale)}</dd>
                    <dt className="text-aistroyka-text-tertiary">{t("injectionDetected")}</dt>
                    <dd>{adminAiRequestExplorerBoolean(data.llm.injection_detected, locale)}</dd>
                    <dt className="text-aistroyka-text-tertiary">{t("securityBlocked")}</dt>
                    <dd>{adminAiRequestExplorerBoolean(data.llm.security_blocked, locale)}</dd>
                  </dl>
                </DashboardGlassCard>
              ) : (
                <p className="text-aistroyka-subheadline text-aistroyka-text-tertiary">{t("noLlmLogForRequest")}</p>
              )}

              {data.retrieval_logs?.length ? (
                <DashboardGlassCard>
                  <h2 className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">{t("retrievalLogs")}</h2>
                  <ul className="mt-2 space-y-2 text-aistroyka-caption">
                    {data.retrieval_logs.map((r) => (
                      <li key={r.id}>
                        {t("retrievedCount")}: {r.retrieved_count}, {t("avgSimilarity")}: {String(r.avg_similarity)},{" "}
                        {t("maxSimilarity")}: {String(r.max_similarity)}, {t("lowConfidence")}:{" "}
                        {adminAiRequestExplorerBoolean(r.low_confidence, locale)}
                      </li>
                    ))}
                  </ul>
                </DashboardGlassCard>
              ) : null}

              {data.chat_messages?.length ? (
                <DashboardGlassCard>
                  <h2 className="text-aistroyka-subheadline font-semibold text-aistroyka-text-primary">
                    {t("chatMessagesByRequestId")}
                  </h2>
                  <ul className="mt-2 space-y-2 text-aistroyka-caption">
                    {data.chat_messages.map((m) => (
                      <li key={m.id}>
                        <span className="font-medium">{m.role}</span>: {m.content.slice(0, 100)}
                        {m.content.length > 100 ? "…" : ""}{" "}
                        {m.low_confidence ? `(${t("lowConfidence")})` : ""}
                      </li>
                    ))}
                  </ul>
                </DashboardGlassCard>
              ) : null}
            </div>
          )}
        </QueryBoundary>
      ) : (
        <p className="text-aistroyka-subheadline text-aistroyka-text-tertiary">{lookupHint}</p>
      )}
    </div>
  );
}
