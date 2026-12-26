import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildUgcTicketBody,
  buildUgcTicketSubject,
  isUgcTicketSubject,
  type UgcContentType,
  type UgcReportInput,
} from "./ugc-report";

export type UgcReportRecord = {
  id: string;
  subject: string;
  status: string;
  created_at: string;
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

export async function userBelongsToTenant(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
): Promise<boolean> {
  const { data: owned } = await supabase
    .from("tenants")
    .select("id")
    .eq("id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (owned?.id) return true;

  const { data: member } = await supabase
    .from("tenant_members")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(member?.user_id);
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
    const sameTenant = await userBelongsToTenant(input.supabase, input.tenantId, input.report.targetUserId!);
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
