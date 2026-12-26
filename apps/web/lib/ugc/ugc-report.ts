export const UGC_TICKET_PREFIX = "UGC report:";

export const UGC_REPORT_KINDS = ["content", "user"] as const;
export const UGC_CONTENT_TYPES = ["report", "task_message", "document", "photo"] as const;
export const UGC_REASONS = ["spam", "harassment", "illegal", "privacy", "other"] as const;

export type UgcReportKind = (typeof UGC_REPORT_KINDS)[number];
export type UgcContentType = (typeof UGC_CONTENT_TYPES)[number];
export type UgcReason = (typeof UGC_REASONS)[number];

export type UgcReportInput = {
  kind: UgcReportKind;
  contentType?: UgcContentType;
  targetId?: string;
  targetUserId?: string;
  reason: UgcReason;
  details: string;
};

export type UgcReportParseResult =
  | { ok: true; value: UgcReportInput }
  | { ok: false; code: "validation_error"; message: string };

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function trimmedId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 80 ? trimmed : null;
}

export function parseUgcReportInput(body: unknown): UgcReportParseResult {
  if (!body || typeof body !== "object") {
    return { ok: false, code: "validation_error", message: "Report payload is required." };
  }
  const raw = body as Record<string, unknown>;
  if (!isOneOf(raw.kind, UGC_REPORT_KINDS)) {
    return { ok: false, code: "validation_error", message: "Report kind must be content or user." };
  }
  if (!isOneOf(raw.reason, UGC_REASONS)) {
    return { ok: false, code: "validation_error", message: "A supported report reason is required." };
  }
  const details = typeof raw.details === "string" ? raw.details.trim() : "";
  if (details.length < 3 || details.length > 2000) {
    return { ok: false, code: "validation_error", message: "Details must be between 3 and 2000 characters." };
  }

  if (raw.kind === "content") {
    if (!isOneOf(raw.contentType, UGC_CONTENT_TYPES)) {
      return { ok: false, code: "validation_error", message: "A supported content type is required." };
    }
    const targetId = trimmedId(raw.targetId);
    if (!targetId) {
      return { ok: false, code: "validation_error", message: "A content target id is required." };
    }
    return {
      ok: true,
      value: { kind: "content", contentType: raw.contentType, targetId, reason: raw.reason, details },
    };
  }

  const targetUserId = trimmedId(raw.targetUserId);
  if (!targetUserId) {
    return { ok: false, code: "validation_error", message: "A user target id is required." };
  }
  return {
    ok: true,
    value: { kind: "user", targetUserId, reason: raw.reason, details },
  };
}

export function buildUgcTicketSubject(input: UgcReportInput): string {
  if (input.kind === "user") {
    return `${UGC_TICKET_PREFIX} user ${input.targetUserId}`;
  }
  return `${UGC_TICKET_PREFIX} ${input.contentType} ${input.targetId}`;
}

export function isUgcTicketSubject(subject: string | null | undefined): boolean {
  return typeof subject === "string" && subject.startsWith(UGC_TICKET_PREFIX);
}

export function ugcUserReportTargetId(subject: string | null | undefined): string | null {
  if (typeof subject !== "string") return null;
  const prefix = `${UGC_TICKET_PREFIX} user `;
  if (!subject.startsWith(prefix)) return null;
  const targetUserId = subject.slice(prefix.length).trim();
  return targetUserId.length > 0 ? targetUserId : null;
}

export function ugcReportAccusesUser(subject: string | null | undefined, userId: string): boolean {
  return ugcUserReportTargetId(subject) === userId;
}

export function buildUgcTicketBody(input: {
  reporterUserId: string;
  tenantId: string;
  report: UgcReportInput;
}): string {
  const target =
    input.report.kind === "user"
      ? `user:${input.report.targetUserId}`
      : `${input.report.contentType}:${input.report.targetId}`;
  return [
    `kind=${input.report.kind}`,
    `target=${target}`,
    `reason=${input.report.reason}`,
    `tenant=${input.tenantId}`,
    `reporter=${input.reporterUserId}`,
    "",
    input.report.details,
  ].join("\n");
}
