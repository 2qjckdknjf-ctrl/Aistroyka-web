"use client";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { mapBillingCabinetError } from "@/lib/i18n/billing-cabinet-api-errors";

type Subscription = {
  plan: string;
  extraSeats: number;
  seats: number;
  used: number;
  status: string;
  cycle: string;
  periodEnd: number;
  changePending: boolean;
  /** False for Enterprise/custom seats — portal still available. */
  selfServe?: boolean;
  aiIncluded?: number;
  aiOverage?: number;
  aiTotal?: number;
  retryChange?: { plan: string; extraSeats: number; revision: string } | null;
};
type Quote = { revision: string; scheduled: boolean; effectiveAt: number | null; seats: number; recurringNet: number; dueNow: number; currency: string; cycle: string };
export function SubscriptionCabinetClient() {
  const t = useTranslations("billingPage");
  const locale = useLocale();
  const [sub, setSub] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState("starter");
  const [extraSeats, setExtraSeats] = useState(0);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function load() {
    try {
      const r = await fetch("/api/v1/billing/subscription", { cache: "no-store" });
      const data = await r.json();
      if (!r.ok) throw new Error(mapBillingCabinetError(data.error));
      setSub(data.subscription);
      if (data.subscription) { setPlan(data.subscription.plan); setExtraSeats(data.subscription.extraSeats); }
    } catch (e) { setError(mapBillingCabinetError(e instanceof Error ? e.message : "billing_unavailable")); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const money = (cents: number, currency = "eur") => new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
  const date = (timestamp: number) => new Date(timestamp * 1000).toLocaleDateString(locale);
  async function change(confirm: boolean, retry = false) {
    setBusy(true); setError(""); setNotice("");
    try {
      const r = await fetch("/api/v1/billing/subscription", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(retry && sub?.retryChange ? { ...sub.retryChange, confirm: true } : { plan, extraSeats, confirm, revision: quote?.revision }) });
      const data = await r.json();
      if (!r.ok) throw new Error(mapBillingCabinetError(data.error));
      if (!confirm) setQuote(data);
      else if (data.url) window.location.assign(data.url);
      else { setQuote(null); setNotice(data.scheduled ? t("scheduledSuccess") : t("processing")); await load(); }
    } catch (e) { setError(mapBillingCabinetError(e instanceof Error ? e.message : "billing_unavailable")); }
    finally { setBusy(false); }
  }
  async function portal() {
    setBusy(true); setError("");
    try {
      const r = await fetch(`/api/v1/billing/portal?return_url=${encodeURIComponent(`${window.location.origin}/${locale}/billing`)}`);
      const data = await r.json();
      if (!r.ok || !data.url) throw new Error(mapBillingCabinetError(typeof data.error === "string" ? data.error : "billing_unavailable"));
      window.location.assign(data.url);
    } catch (e) { setError(mapBillingCabinetError(e instanceof Error ? e.message : "billing_unavailable")); setBusy(false); }
  }
  async function buyAiOverage() {
    setBusy(true); setError(""); setNotice("");
    try {
      const origin = window.location.origin;
      const r = await fetch("/api/v1/billing/checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_key: "ai_overage_100",
          success_url: `${origin}/${locale}/billing?ai=ok`,
          cancel_url: `${origin}/${locale}/billing?ai=cancel`,
        }),
      });
      const data = await r.json();
      if (!r.ok || !data.url) throw new Error(mapBillingCabinetError(typeof data.error === "string" ? data.error : "billing_unavailable"));
      window.location.assign(data.url);
    } catch (e) {
      setError(mapBillingCabinetError(e instanceof Error ? e.message : "billing_unavailable"));
      setBusy(false);
    }
  }
  const button = "rounded-xl bg-aistroyka-accent px-5 py-3 font-semibold text-slate-950 disabled:opacity-50";
  return <section className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10 sm:px-6">
    <Link href="/dashboard" className="text-sm underline">{t("back")}</Link>
    <h1 className="text-3xl font-bold">{t("title")}</h1><p className="text-aistroyka-text-secondary">{t("subtitle")}</p>
    {loading && <p role="status">{t("loading")}</p>}
    {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">{t.has(`errors.${error}`) ? t(`errors.${error}`) : t("errors.billing_unavailable")}</p>}
    {notice && <p role="status" className="rounded-xl border border-aistroyka-border-subtle p-4">{notice}</p>}
    {!loading && !error && !sub && <div className="space-y-4 rounded-2xl border border-aistroyka-border-subtle bg-aistroyka-surface p-6"><p>{t("emptySubtitle")}</p><Link href="/subscribe" className={`${button} inline-block !text-slate-950`}>{t("choose")}</Link></div>}
    {sub && <>
      <div className="grid gap-4 rounded-2xl border border-aistroyka-border-subtle bg-aistroyka-surface p-6 sm:grid-cols-2">
        <p><span className="block text-sm text-aistroyka-text-secondary">{t("plan")}</span><strong>{sub.plan === "starter" ? "Starter" : sub.plan === "team" ? "Team" : "Business"}</strong></p>
        <p><span className="block text-sm text-aistroyka-text-secondary">{t("status")}</span>{t.has(`states.${sub.status}`) ? t(`states.${sub.status}`) : sub.status}</p>
        <p>{t("seats", { used: sub.used, total: sub.seats })}</p><p>{t("periodEnd")}: {date(sub.periodEnd)}</p>
        <p className="sm:col-span-2">{t("aiQuota", { included: sub.aiIncluded ?? 0, overage: sub.aiOverage ?? 0, total: sub.aiTotal ?? 0 })}</p>
      </div>
      <button className={button} disabled={busy} onClick={portal}>{t("portal")}</button>
      <div className="space-y-3 rounded-2xl border border-aistroyka-border-subtle bg-aistroyka-surface p-6">
        <h2 className="text-xl font-semibold">{t("aiPackTitle")}</h2>
        <p className="text-sm text-aistroyka-text-secondary">{t("aiPackHelp")}</p>
        <button type="button" className={button} disabled={busy || !["active", "trialing"].includes(sub.status)} onClick={() => void buyAiOverage()}>
          {busy ? t("loading") : t("aiPackBuy")}
        </button>
      </div>
      {sub.changePending && <p role="status">{t("pending")}</p>}
      {sub.retryChange && sub.selfServe !== false && <div className="space-y-3"><p>{t("retryHelp")}</p><button className={button} disabled={busy} onClick={() => change(true, true)}>{t("retryChange")}</button></div>}
      {sub.selfServe !== false && <form className="space-y-5 rounded-2xl border border-aistroyka-border-subtle bg-aistroyka-surface p-6" onSubmit={e => { e.preventDefault(); void change(false); }}>
        <h2 className="text-xl font-semibold">{t("manage")}</h2><p className="text-sm text-aistroyka-text-secondary">{t("rules")}</p>
        <label className="block">{t("plan")}<select className="mt-2 block w-full rounded-lg border-aistroyka-border-subtle bg-aistroyka-surface p-3" value={plan} disabled={busy || sub.changePending} onChange={e => { setPlan(e.target.value); setQuote(null); }}>
          <option value="starter">Starter · 3</option><option value="team">Team · 20</option><option value="business">Business · 100</option>
        </select></label>
        <label className="block">{t("extraSeats")}<input type="number" min="0" max="1000" step="1" required className="mt-2 block w-full rounded-lg border-aistroyka-border-subtle bg-aistroyka-surface p-3" value={extraSeats} disabled={busy || sub.changePending} onChange={e => { setExtraSeats(e.target.valueAsNumber); setQuote(null); }}/></label>
        <button type="submit" className={button} disabled={busy || sub.changePending || sub.status !== "active"}>{busy ? t("loading") : t("preview")}</button>
        {quote && <div className="space-y-3 rounded-xl border border-aistroyka-border-subtle p-4" aria-live="polite">
          <p>{t("recurring", { amount: money(quote.recurringNet), cycle: t(quote.cycle === "annual" ? "annual" : "monthly") })}</p>
          <p>{quote.scheduled ? t("effective", { date: date(quote.effectiveAt!) }) : t("dueNow", { amount: money(quote.dueNow) })}</p>
          <p className="text-sm">{t("confirmHelp")}</p>
          <button type="button" className={button} disabled={busy} onClick={() => change(true)}>{t("confirm")}</button>
        </div>}
      </form>}
    </>}
  </section>;
}
