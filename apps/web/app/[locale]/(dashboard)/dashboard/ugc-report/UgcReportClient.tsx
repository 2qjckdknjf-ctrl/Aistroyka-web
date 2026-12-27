"use client";

import { FormEvent, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

type UgcReportRow = {
  id: string;
  subject: string;
  status: string;
  created_at: string;
};

export function UgcReportClient() {
  const t = useTranslations("dashboard.ugcReport");
  const [kind, setKind] = useState<"content" | "user">("content");
  const [contentType, setContentType] = useState("task_message");
  const [targetId, setTargetId] = useState("");
  const [targetUserId, setTargetUserId] = useState("");
  const [reason, setReason] = useState("other");
  const [details, setDetails] = useState("");
  const [reports, setReports] = useState<UgcReportRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  async function loadReports() {
    const response = await fetch("/api/v1/ugc/reports", { credentials: "include" });
    if (!response.ok) return;
    const payload = (await response.json()) as { data?: UgcReportRow[] };
    setReports(payload.data ?? []);
  }

  useEffect(() => {
    void loadReports();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setSaved(false);
    const body =
      kind === "user"
        ? { kind, targetUserId, reason, details }
        : { kind, contentType, targetId, reason, details };
    const response = await fetch("/api/v1/ugc/reports", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    setLoading(false);
    if (!response.ok) {
      setError(t("submitFailed"));
      return;
    }
    setSaved(true);
    setDetails("");
    await loadReports();
  }

  return (
    <section className="space-y-6">
      <p className="text-aistroyka-subheadline text-aistroyka-text-secondary">{t("subtitle")}</p>
      <p className="text-sm text-aistroyka-text-secondary">
        <Link href="/dashboard/support">{t("backToSupport")}</Link>
      </p>
      <form onSubmit={submit} className="card space-y-3">
        <label className="block text-sm">
          {t("kindLabel")}
          <select className="input-field mt-1" value={kind} onChange={(event) => setKind(event.target.value as "content" | "user")}>
            <option value="content">{t("kindContent")}</option>
            <option value="user">{t("kindUser")}</option>
          </select>
        </label>
        {kind === "content" ? (
          <>
            <label className="block text-sm">
              {t("contentTypeLabel")}
              <select className="input-field mt-1" value={contentType} onChange={(event) => setContentType(event.target.value)}>
                <option value="report">{t("contentReport")}</option>
                <option value="task_message">{t("contentTaskMessage")}</option>
                <option value="document">{t("contentDocument")}</option>
                <option value="photo">{t("contentPhoto")}</option>
              </select>
            </label>
            <label className="block text-sm">
              {t("targetIdLabel")}
              <input className="input-field mt-1" value={targetId} onChange={(event) => setTargetId(event.target.value)} required />
            </label>
          </>
        ) : (
          <label className="block text-sm">
            {t("targetUserLabel")}
            <input className="input-field mt-1" value={targetUserId} onChange={(event) => setTargetUserId(event.target.value)} required />
          </label>
        )}
        <label className="block text-sm">
          {t("reasonLabel")}
          <select className="input-field mt-1" value={reason} onChange={(event) => setReason(event.target.value)}>
            <option value="spam">{t("reasonSpam")}</option>
            <option value="harassment">{t("reasonHarassment")}</option>
            <option value="illegal">{t("reasonIllegal")}</option>
            <option value="privacy">{t("reasonPrivacy")}</option>
            <option value="other">{t("reasonOther")}</option>
          </select>
        </label>
        <label className="block text-sm">
          {t("detailsLabel")}
          <textarea className="input-field mt-1 min-h-28" value={details} onChange={(event) => setDetails(event.target.value)} required />
        </label>
        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? t("sending") : t("submit")}
        </button>
        {error ? <p className="text-sm text-aistroyka-error">{error}</p> : null}
        {saved ? <p className="text-sm text-aistroyka-text-secondary">{t("saved")}</p> : null}
      </form>
      <section className="card">
        <h2 className="text-aistroyka-headline font-semibold text-aistroyka-text-primary">{t("myReports")}</h2>
        <ul className="mt-3 space-y-2">
          {reports.length === 0 ? <li>{t("noReports")}</li> : null}
          {reports.map((report) => (
            <li key={report.id}>
              {report.subject} · {report.status}
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
