"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

type Overview = {
  totalTenants: number;
  activeUsers: number;
  pendingInvites: number;
  openSupportEvents: number;
  recentSupportEvents: Array<{ id: string; subject: string; status: string; priority: string }>;
};

type TenantRow = {
  id: string;
  name: string | null;
  user_id: string | null;
  membersCount: number;
  invitationsCount: number;
  projectsCount: number;
};

type UserRow = {
  userId: string;
  memberships: Array<{ tenant_id: string; role: string }>;
  platformOwnerGrant: string | null;
};

type SupportTicket = {
  id: string;
  subject: string;
  status: string;
  priority: string;
  requester_user_id: string;
  tenant_id: string | null;
};

type AuditItem = {
  id: string;
  action: string;
  entity: string | null;
  entity_id: string | null;
  created_at: string;
};

type Diagnostics = {
  auth: { userId: string; role: string };
  inviteToken: { exists: boolean; expired?: boolean };
  mobileLinks: Record<string, string | null>;
};

const TICKET_STATUSES = ["in_progress", "waiting_user", "resolved", "closed"] as const;

export function PlatformAdminConsoleClient() {
  const t = useTranslations("platformAdmin");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [audit, setAudit] = useState<AuditItem[]>([]);
  const [diagnostics, setDiagnostics] = useState<Diagnostics | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [thread, setThread] = useState<Array<{ id: string; author_type: string; body: string; created_at: string }>>([]);
  const [reply, setReply] = useState("");
  const [statusUpdate, setStatusUpdate] = useState("in_progress");
  const [error, setError] = useState<string | null>(null);

  function statusLabel(status: string): string {
    switch (status) {
      case "in_progress":
        return t("statusInProgress");
      case "waiting_user":
        return t("statusWaitingUser");
      case "resolved":
        return t("statusResolved");
      case "closed":
        return t("statusClosed");
      case "open":
        return t("statusOpen");
      default:
        return status;
    }
  }

  async function loadAll() {
    const [overviewRes, tenantsRes, usersRes, ticketsRes, auditRes, diagnosticsRes] = await Promise.all([
      fetch("/api/v1/platform/overview"),
      fetch("/api/v1/platform/tenants"),
      fetch("/api/v1/platform/users"),
      fetch("/api/v1/platform/support/tickets"),
      fetch("/api/v1/platform/audit?limit=30"),
      fetch("/api/v1/platform/diagnostics"),
    ]);

    const [overviewJson, tenantsJson, usersJson, ticketsJson, auditJson, diagnosticsJson] = await Promise.all([
      overviewRes.json().catch(() => ({})),
      tenantsRes.json().catch(() => ({})),
      usersRes.json().catch(() => ({})),
      ticketsRes.json().catch(() => ({})),
      auditRes.json().catch(() => ({})),
      diagnosticsRes.json().catch(() => ({})),
    ]);

    if (
      !overviewRes.ok ||
      !tenantsRes.ok ||
      !usersRes.ok ||
      !ticketsRes.ok ||
      !auditRes.ok ||
      !diagnosticsRes.ok
    ) {
      setError(t("loadFailed"));
      return;
    }

    setOverview(overviewJson.data as Overview);
    setTenants((tenantsJson.data ?? []) as TenantRow[]);
    setUsers((usersJson.data ?? []) as UserRow[]);
    const loadedTickets = (ticketsJson.data ?? []) as SupportTicket[];
    setTickets(loadedTickets);
    setAudit((auditJson.data ?? []) as AuditItem[]);
    setDiagnostics(diagnosticsJson.data as Diagnostics);
    if (!selectedTicketId && loadedTickets.length > 0) {
      setSelectedTicketId(loadedTickets[0].id);
    }
  }

  async function loadThread(ticketId: string) {
    const response = await fetch(`/api/v1/platform/support/tickets/${ticketId}/messages`);
    const json = await response.json().catch(() => ({}));
    if (response.ok) {
      setThread(json.data ?? []);
    }
  }

  useEffect(() => {
    void loadAll();
    // Initial platform-admin load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedTicketId) {
      void loadThread(selectedTicketId);
    }
  }, [selectedTicketId]);

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTicketId || !reply.trim()) return;
    const response = await fetch(`/api/v1/platform/support/tickets/${selectedTicketId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: reply.trim(), status: statusUpdate }),
    });
    if (!response.ok) {
      setError(t("replyFailed"));
      return;
    }
    setReply("");
    await loadThread(selectedTicketId);
    await loadAll();
  }

  async function updateStatus(ticketId: string, status: string) {
    const response = await fetch("/api/v1/platform/support/tickets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId, status }),
    });
    if (!response.ok) {
      setError(t("statusFailed"));
      return;
    }
    await loadAll();
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-aistroyka-title2 font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-aistroyka-subheadline text-aistroyka-text-secondary">{t("subtitle")}</p>
      </header>

      {error ? <p className="text-sm text-aistroyka-error">{error}</p> : null}

      <div className="grid gap-3 md:grid-cols-4">
        <div className="card">
          <p className="text-xs text-aistroyka-text-tertiary">{t("tenants")}</p>
          <p className="text-2xl font-semibold">{overview?.totalTenants ?? 0}</p>
        </div>
        <div className="card">
          <p className="text-xs text-aistroyka-text-tertiary">{t("activeUsers")}</p>
          <p className="text-2xl font-semibold">{overview?.activeUsers ?? 0}</p>
        </div>
        <div className="card">
          <p className="text-xs text-aistroyka-text-tertiary">{t("pendingInvites")}</p>
          <p className="text-2xl font-semibold">{overview?.pendingInvites ?? 0}</p>
        </div>
        <div className="card">
          <p className="text-xs text-aistroyka-text-tertiary">{t("openSupportEvents")}</p>
          <p className="text-2xl font-semibold">{overview?.openSupportEvents ?? 0}</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-aistroyka-headline font-semibold">{t("tenants")}</h2>
          <ul className="mt-3 max-h-72 space-y-2 overflow-auto text-sm">
            {tenants.map((tenant) => (
              <li key={tenant.id} className="rounded-card border border-aistroyka-border-subtle px-3 py-2">
                <p className="font-medium">{tenant.name ?? t("untitledTenant")}</p>
                <p className="text-aistroyka-text-tertiary">
                  {t("tenantMeta", {
                    id: tenant.id,
                    members: tenant.membersCount,
                    invites: tenant.invitationsCount,
                    projects: tenant.projectsCount,
                  })}
                </p>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="text-aistroyka-headline font-semibold">{t("users")}</h2>
          <ul className="mt-3 max-h-72 space-y-2 overflow-auto text-sm">
            {users.map((user) => (
              <li key={user.userId} className="rounded-card border border-aistroyka-border-subtle px-3 py-2">
                <p className="font-medium">{user.userId}</p>
                <p className="text-aistroyka-text-tertiary">
                  {t("userMeta", {
                    memberships: user.memberships.length,
                    grant: user.platformOwnerGrant ?? t("none"),
                  })}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-aistroyka-headline font-semibold">{t("supportTickets")}</h2>
          <ul className="mt-3 max-h-72 space-y-2 overflow-auto text-sm">
            {tickets.map((ticket) => (
              <li key={ticket.id} className="rounded-card border border-aistroyka-border-subtle px-3 py-2">
                <button type="button" className="w-full text-left" onClick={() => setSelectedTicketId(ticket.id)}>
                  <p className="font-medium">{ticket.subject}</p>
                  <p className="text-aistroyka-text-tertiary">
                    {statusLabel(ticket.status)} · {ticket.priority} · {ticket.requester_user_id}
                  </p>
                </button>
                <div className="mt-2 flex gap-2">
                  {TICKET_STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      className="btn-secondary text-xs"
                      onClick={() => updateStatus(ticket.id, status)}
                    >
                      {statusLabel(status)}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="text-aistroyka-headline font-semibold">{t("supportThread")}</h2>
          {selectedTicketId ? (
            <>
              <ul className="mt-3 max-h-56 space-y-2 overflow-auto text-sm">
                {thread.map((msg) => (
                  <li key={msg.id} className="rounded-card border border-aistroyka-border-subtle px-3 py-2">
                    <p className="text-xs text-aistroyka-text-tertiary">
                      {msg.author_type} · {new Date(msg.created_at).toLocaleString()}
                    </p>
                    <p>{msg.body}</p>
                  </li>
                ))}
              </ul>
              <form onSubmit={sendReply} className="mt-3 space-y-2">
                <select
                  value={statusUpdate}
                  onChange={(event) => setStatusUpdate(event.target.value)}
                  className="input-field"
                >
                  {TICKET_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
                <textarea
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  className="input-field min-h-20"
                  placeholder={t("ownerReply")}
                  required
                />
                <button type="submit" className="btn-primary">
                  {t("sendReply")}
                </button>
              </form>
            </>
          ) : (
            <p className="mt-3 text-sm text-aistroyka-text-tertiary">{t("selectTicket")}</p>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-aistroyka-headline font-semibold">{t("diagnostics")}</h2>
          <pre className="mt-3 max-h-72 overflow-auto rounded-card bg-aistroyka-bg-primary p-3 text-xs">
            {JSON.stringify(diagnostics, null, 2)}
          </pre>
        </section>
        <section className="card">
          <h2 className="text-aistroyka-headline font-semibold">{t("auditLog")}</h2>
          <ul className="mt-3 max-h-72 space-y-2 overflow-auto text-xs">
            {audit.map((row) => (
              <li key={row.id} className="rounded-card border border-aistroyka-border-subtle px-3 py-2">
                <p className="font-medium">{row.action}</p>
                <p className="text-aistroyka-text-tertiary">
                  {row.entity ?? t("ownerApi")} · {row.entity_id ?? "—"} · {new Date(row.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
