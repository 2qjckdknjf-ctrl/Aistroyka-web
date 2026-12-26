import { describe, expect, it } from "vitest";
import {
  buildUgcTicketBody,
  buildUgcTicketSubject,
  isUgcTicketSubject,
  parseUgcReportInput,
} from "./ugc-report";

describe("parseUgcReportInput", () => {
  it("accepts a content report and a user report", () => {
    expect(
      parseUgcReportInput({
        kind: "content",
        contentType: "task_message",
        targetId: "msg-1",
        reason: "harassment",
        details: "Abusive message in task chat",
      }),
    ).toEqual({
      ok: true,
      value: {
        kind: "content",
        contentType: "task_message",
        targetId: "msg-1",
        reason: "harassment",
        details: "Abusive message in task chat",
      },
    });
    expect(
      parseUgcReportInput({
        kind: "user",
        targetUserId: "user-2",
        reason: "spam",
        details: "Repeated spam",
      }).ok,
    ).toBe(true);
  });

  it("rejects missing targets and short details", () => {
    expect(parseUgcReportInput({ kind: "content", reason: "spam", details: "nope" }).ok).toBe(false);
    expect(parseUgcReportInput({ kind: "user", reason: "spam", details: "ab" }).ok).toBe(false);
  });
});

describe("UGC ticket markers", () => {
  it("builds a stable subject and body for moderation review", () => {
    const report = parseUgcReportInput({
      kind: "content",
      contentType: "photo",
      targetId: "media-9",
      reason: "privacy",
      details: "Shows a private document",
    });
    expect(report.ok).toBe(true);
    if (!report.ok) return;
    expect(buildUgcTicketSubject(report.value)).toBe("UGC report: photo media-9");
    expect(isUgcTicketSubject("UGC report: photo media-9")).toBe(true);
    expect(isUgcTicketSubject("Need help with billing")).toBe(false);
    expect(
      buildUgcTicketBody({
        reporterUserId: "user-1",
        tenantId: "tenant-a",
        report: report.value,
      }),
    ).toContain("tenant=tenant-a");
  });
});
