import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient } from "@/lib/supabase/admin";
import { hasMinRole } from "@/lib/auth/tenant";
import {
  buildUgcTicketBody,
  buildUgcTicketSubject,
  isUgcTicketSubject,
  ugcReportAccusesUser,
  type UgcContentType,
  type UgcReportInput,
} from "./ugc-report";

export type UgcReportRecord = {
  id: string;
  subject: string;
  status: string;
  created_at: string;
};

export type SupportTicketRecord = {
  id: string;
  subject: string;
  status: string;
  priority: string;
  tenant_id: string | null;
  created_at: string;
  updated_at: string;
  last_reply_at: string | null;
};

export type UgcReportFailure = {
  ok: false;
  status: 400 | 401 | 403 | 404 | 503;
  code: string;
  message: string;
};

const CONTENT_TABLE: Record<UgcContentType, string> = {
  report: "worker_reports",
  task_message: "task_messages",
  document: "project_documents",
  photo: "media",
};

const SUPPORT_TICKET_COLUMNS =
  "id, subject, status, priority, tenant_id, created_at, updated_at, last_reply_at";

async function lookupTenantMembership(
  client: SupabaseClient,
  tenantId: string,
  userId: string,
): Promise<boolean> {
  const { data: owned } = await client
    .from("tenants")
    .select("id")
    .eq("id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (owned?.id) return true;

  const { data: member } = await client
    .from("tenant_members")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(member?.user_id);
}

export async function userBelongsToTenant(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  reporterUserId?: string,
): Promise<boolean> {
  if (await lookupTenantMembership(supabase, tenantId, userId)) return true;
  if (!reporterUserId) return false;

  const { data: reporterOwns } = await supabase
    .from("tenants")
    .select("id")
    .eq("id", tenantId)
    .eq("user_id", reporterUserId)
    .maybeSingle();
  if (!reporterOwns?.id) return false;

  const admin = getAdminClient();
  if (!admin) return false;
  return lookupTenantMembership(admin as unknown as SupabaseClient, tenantId, userId);
}

export async function contentBelongsToTenant(
  supabase: SupabaseClient,
  tenantId: string,
  contentType: UgcContentType,
  targetId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from(CONTENT_TABLE[contentType])
    .select("id")
    .eq("id", targetId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return Boolean(data?.id);
}

export async function createUgcReport(input: {
  supabase: SupabaseClient;
  reporterUserId: string;
  tenantId: string | null;
  report: UgcReportInput;
}): Promise<{ ok: true; ticket: UgcReportRecord } | UgcReportFailure> {
  if (!input.reporterUserId) {
    return { ok: false, status: 401, code: "auth_required", message: "Sign in is required." };
  }
  if (!input.tenantId) {
    return { ok: false, status: 403, code: "forbidden", message: "A workspace membership is required." };
  }

  if (input.report.kind === "user") {
    if (input.report.targetUserId === input.reporterUserId) {
      return { ok: false, status: 400, code: "validation_error", message: "You cannot report your own account." };
    }
    const sameTenant = await userBelongsToTenant(
      input.supabase,
      input.tenantId,
      input.report.targetUserId!,
      input.reporterUserId,
    );
    if (!sameTenant) {
      return { ok: false, status: 404, code: "not_found", message: "The reported user is not in this workspace." };
    }
  } else {
    const sameTenant = await contentBelongsToTenant(
      input.supabase,
      input.tenantId,
      input.report.contentType!,
      input.report.targetId!,
    );
    if (!sameTenant) {
      return { ok: false, status: 404, code: "not_found", message: "The reported content is not in this workspace." };
    }
  }

  const nowIso = new Date().toISOString();
  const { data: ticket, error: ticketError } = await input.supabase
    .from("support_tickets")
    .insert({
      tenant_id: input.tenantId,
      requester_user_id: input.reporterUserId,
      subject: buildUgcTicketSubject(input.report),
      priority: input.report.reason === "illegal" || input.report.reason === "harassment" ? "high" : "normal",
      status: "open",
      last_reply_at: nowIso,
      updated_at: nowIso,
    })
    .select("id, subject, status, created_at")
    .single();
  if (ticketError || !ticket) {
    return { ok: false, status: 503, code: "ugc_report_unavailable", message: "The report could not be saved." };
  }

  const { error: messageError } = await input.supabase.from("support_ticket_messages").insert({
    ticket_id: ticket.id,
    author_user_id: input.reporterUserId,
    author_type: "user",
    body: buildUgcTicketBody({
      reporterUserId: input.reporterUserId,
      tenantId: input.tenantId,
      report: input.report,
    }),
  });
  if (messageError) {
    return { ok: false, status: 503, code: "ugc_report_unavailable", message: "The report was created, but details failed to save." };
  }

  return { ok: true, ticket };
}

export async function listOwnUgcReports(
  supabase: SupabaseClient,
  reporterUserId: string,
): Promise<{ ok: true; reports: UgcReportRecord[] } | UgcReportFailure> {
  if (!reporterUserId) {
    return { ok: false, status: 401, code: "auth_required", message: "Sign in is required." };
  }
  const { data, error } = await supabase
    .from("support_tickets")
    .select("id, subject, status, created_at")
    .eq("requester_user_id", reporterUserId)
    .order("created_at", { ascending: false });
  if (error) {
    return { ok: false, status: 503, code: "ugc_report_unavailable", message: "Reports could not be loaded." };
  }
  return {
    ok: true,
    reports: (data ?? []).filter((row) => isUgcTicketSubject(row.subject)),
  };
}

export async function listSupportTicketsForUser(
  supabase: SupabaseClient,
  userId: string,
  tenantId: string | null,
): Promise<{ ok: true; tickets: SupportTicketRecord[] } | { ok: false; status: 500; message: string }> {
  const { data: ownTickets, error } = await supabase
    .from("support_tickets")
    .select(SUPPORT_TICKET_COLUMNS)
    .eq("requester_user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) return { ok: false, status: 500, message: "Unable to load tickets." };

  const tickets = [...((ownTickets ?? []) as SupportTicketRecord[])];
  if (!tenantId || !(await hasMinRole(supabase, tenantId, "admin"))) {
    return { ok: true, tickets };
  }

  const admin = getAdminClient();
  if (!admin) return { ok: true, tickets };
  const adminDb = admin as unknown as SupabaseClient;

  const { data: tenantTickets, error: tenantError } = await adminDb
    .from("support_tickets")
    .select(SUPPORT_TICKET_COLUMNS)
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false });
  if (tenantError) return { ok: false, status: 500, message: "Unable to load tickets." };

  const seen = new Set(tickets.map((ticket) => ticket.id));
  for (const ticket of (tenantTickets ?? []) as SupportTicketRecord[]) {
    if (seen.has(ticket.id)) continue;
    if (!isUgcTicketSubject(ticket.subject)) continue;
    if (ugcReportAccusesUser(ticket.subject, userId)) continue;
    tickets.push(ticket);
    seen.add(ticket.id);
  }
  tickets.sort((a, b) => (a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : 0));
  return { ok: true, tickets };
}

export async function loadSupportTicketForReader(
  supabase: SupabaseClient,
  userId: string,
  ticketId: string,
): Promise<
  | { ok: true; ticket: { id: string; requester_user_id: string; subject: string; tenant_id: string | null }; viaAdmin: boolean }
  | { ok: false }
> {
  const { data: sessionTicket } = await supabase
    .from("support_tickets")
    .select("id, requester_user_id, subject, tenant_id")
    .eq("id", ticketId)
    .maybeSingle();
  if (sessionTicket?.id && sessionTicket.requester_user_id === userId) {
    return { ok: true, ticket: sessionTicket, viaAdmin: false };
  }

  const admin = getAdminClient();
  if (!admin) return { ok: false };
  const { data: ticket } = await (admin as unknown as SupabaseClient)
    .from("support_tickets")
    .select("id, requester_user_id, subject, tenant_id")
    .eq("id", ticketId)
    .maybeSingle();
  const reviewTicket = ticket as {
    id: string;
    requester_user_id: string;
    subject: string;
    tenant_id: string | null;
  } | null;
  if (!reviewTicket?.id || !reviewTicket.tenant_id || !isUgcTicketSubject(reviewTicket.subject)) return { ok: false };
  if (ugcReportAccusesUser(reviewTicket.subject, userId)) return { ok: false };
  if (!(await hasMinRole(supabase, reviewTicket.tenant_id, "admin"))) return { ok: false };
  return { ok: true, ticket: reviewTicket, viaAdmin: true };
}
