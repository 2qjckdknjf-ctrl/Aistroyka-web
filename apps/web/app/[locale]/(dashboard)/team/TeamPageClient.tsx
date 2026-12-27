"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { tenantMemberDisplayLabel } from "@/lib/domain/team/tenant-member-label";

type Member = {
  user_id: string;
  role: string;
  created_at: string;
  is_owner: boolean;
  email?: string | null;
};
type Invitation = { id: string; email: string; role: string; expires_at: string };

export function TeamPageClient({
  members,
  invitations,
  canManage,
  currentUserId,
  teamFeaturesAvailable = true,
  skin = "default",
}: {
  members: Member[];
  invitations: Invitation[];
  canManage: boolean;
  currentUserId: string;
  teamFeaturesAvailable?: boolean;
  skin?: "default" | "canon";
}) {
  const t = useTranslations("team");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member" | "viewer">("member");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setInviteLink(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return;
    setLoading(true);
    try {
      const res = await fetch("/api/v1/tenant/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? t("inviteError"));
        return;
      }
      setMessage(t("inviteSuccess"));
      setInviteLink(data.data?.accept_link ?? null);
      setEmail("");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleRevoke(userId: string) {
    if (!confirm(t("revoke") + "?")) return;
    setRevoking(userId);
    setError(null);
    try {
      const res = await fetch("/api/v1/tenant/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? t("inviteError"));
      else router.refresh();
    } finally {
      setRevoking(null);
    }
  }

  function copyLink() {
    if (inviteLink) {
      navigator.clipboard.writeText(inviteLink);
      setMessage(t("copyLink"));
    }
  }

  const roleLabel = (r: string) => {
    if (r === "owner") return t("owner");
    if (r === "admin") return t("admin");
    if (r === "member") return t("member");
    return t("viewer");
  };

  const inviteDisabled = canManage && !teamFeaturesAvailable;
  const isCanon = skin === "canon";
  const sectionClass = isCanon ? "canon-glass p-4" : "card";
  const headingClass = isCanon
    ? "text-lg font-semibold text-[var(--canon-text-primary)]"
    : "text-lg font-semibold text-aistroyka-text-primary";
  const labelClass = isCanon
    ? "mb-1 block text-sm font-medium text-[var(--canon-text-secondary)]"
    : "mb-1 block text-sm font-medium text-aistroyka-text-primary";
  const inputClass = isCanon ? "canon-field" : "input-field";
  const primaryBtnClass = isCanon ? "canon-gold-btn" : "btn-primary";
  const secondaryBtnClass = isCanon ? "canon-ghost-btn !text-sm" : "btn-secondary text-sm";
  const memberRowClass = isCanon
    ? "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--canon-border-glass)] bg-[rgba(255,255,255,0.04)] px-4 py-2.5"
    : "flex flex-wrap items-center justify-between gap-2 rounded-card border border-aistroyka-border-subtle bg-aistroyka-surface-raised/80 px-4 py-2.5";

  return (
    <div className="space-y-8">
      {canManage && (
        <section className={`${sectionClass} ${inviteDisabled ? "opacity-75" : ""}`}>
          <h2 className={headingClass}>{t("invite")}</h2>
          {inviteDisabled && (
            <p className={`mt-2 text-sm ${isCanon ? "text-[var(--canon-warning)]" : "text-aistroyka-warning"}`}>
              {t("migrationRequiredTitle")}
            </p>
          )}
          <form onSubmit={handleInvite} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1">
              <label htmlFor="team-invite-email" className={labelClass}>
                {t("email")}
              </label>
              <input
                id="team-invite-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("invitePlaceholder")}
                className={inputClass}
              />
            </div>
            <div className="w-36">
              <label htmlFor="team-invite-role" className={labelClass}>
                {t("role")}
              </label>
              <select
                id="team-invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value as "admin" | "member" | "viewer")}
                className={inputClass}
              >
                <option value="viewer">{t("viewer")}</option>
                <option value="member">{t("member")}</option>
                <option value="admin">{t("admin")}</option>
              </select>
            </div>
            <button type="submit" disabled={loading || inviteDisabled} className={primaryBtnClass}>
              {loading ? "…" : t("invite")}
            </button>
          </form>
          {message && (
            <p className={`mt-3 text-sm ${isCanon ? "text-[var(--canon-success)]" : "text-aistroyka-success"}`}>
              {message}
            </p>
          )}
          {inviteLink && (
            <div className="mt-3 space-y-2">
              <p className={`text-xs ${isCanon ? "text-[var(--canon-text-muted)]" : "text-aistroyka-text-tertiary"}`}>
                {inviteLink}
              </p>
              <button type="button" onClick={copyLink} className={secondaryBtnClass}>
                {t("copyLink")}
              </button>
            </div>
          )}
          {error && (
            <p
              className={`mt-2 text-sm ${isCanon ? "text-[var(--canon-danger)]" : "text-aistroyka-error"}`}
              role="alert"
            >
              {error}
            </p>
          )}
        </section>
      )}

      <section className={sectionClass}>
        <h2 className={headingClass}>{t("members")}</h2>
        {members.length === 0 ? (
          <p className={`mt-2 text-sm ${isCanon ? "text-[var(--canon-text-muted)]" : "text-aistroyka-text-tertiary"}`}>
            {t("noMembers")}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {members.map((m) => {
              const label = tenantMemberDisplayLabel(m);
              return (
                <li key={m.user_id} className={memberRowClass}>
                  <span
                    className={`text-sm ${m.email ? "" : "font-mono"} ${isCanon ? "text-[var(--canon-text-secondary)]" : "text-aistroyka-text-secondary"}`}
                    title={m.user_id}
                  >
                    {label}
                  </span>
                  <span className={isCanon ? "text-sm text-[var(--canon-text-primary)]" : "text-sm text-aistroyka-text-primary"}>
                    {roleLabel(m.role)}
                  </span>
                  {canManage && !m.is_owner && m.user_id !== currentUserId && (
                    <button
                      type="button"
                      onClick={() => handleRevoke(m.user_id)}
                      disabled={revoking === m.user_id}
                      className={secondaryBtnClass}
                    >
                      {revoking === m.user_id ? "…" : t("revoke")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {canManage && (
        <section className={sectionClass}>
          <h2 className={headingClass}>{t("invitations")}</h2>
          {invitations.length === 0 ? (
            <p className={`mt-2 text-sm ${isCanon ? "text-[var(--canon-text-muted)]" : "text-aistroyka-text-tertiary"}`}>
              {t("noInvitations")}
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {invitations.map((inv) => (
                <li key={inv.id} className={memberRowClass}>
                  <span className={isCanon ? "text-sm text-[var(--canon-text-primary)]" : "text-sm text-aistroyka-text-primary"}>
                    {inv.email}
                  </span>
                  <span className={isCanon ? "text-sm text-[var(--canon-text-secondary)]" : "text-sm text-aistroyka-text-secondary"}>
                    {roleLabel(inv.role)}
                  </span>
                  <span className={isCanon ? "text-xs text-[var(--canon-text-muted)]" : "text-xs text-aistroyka-text-tertiary"}>
                    {new Date(inv.expires_at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
