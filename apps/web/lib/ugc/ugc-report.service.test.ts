import { describe, expect, it, vi } from "vitest";
import { createUgcReport, listOwnUgcReports } from "./ugc-report.service";

function chain(result: { data: unknown; error: unknown }) {
  const api: Record<string, unknown> = {};
  const self = () => api;
  api.select = vi.fn(self);
  api.insert = vi.fn(self);
  api.eq = vi.fn(self);
  api.order = vi.fn(self);
  api.maybeSingle = vi.fn(async () => result);
  api.single = vi.fn(async () => result);
  api.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return api;
}

describe("createUgcReport", () => {
  it("rejects a user from another workspace", async () => {
    const supabase = {
      from: vi.fn((table: string) => {
        if (table === "tenants" || table === "tenant_members") {
          return chain({ data: null, error: null });
        }
        return chain({ data: null, error: null });
      }),
    };
    await expect(
      createUgcReport({
        supabase: supabase as never,
        reporterUserId: "user-1",
        tenantId: "tenant-a",
        report: { kind: "user", targetUserId: "outsider", reason: "spam", details: "Spam account" },
      }),
    ).resolves.toMatchObject({ ok: false, status: 404 });
  });

  it("saves a same-workspace content report as a support ticket", async () => {
    const ticket = { id: "t1", subject: "UGC report: report r1", status: "open", created_at: "now" };
    const supabase = {
      from: vi.fn((table: string) => {
        if (table === "worker_reports") return chain({ data: { id: "r1" }, error: null });
        if (table === "support_tickets") return chain({ data: ticket, error: null });
        if (table === "support_ticket_messages") return chain({ data: { id: "m1" }, error: null });
        return chain({ data: null, error: null });
      }),
    };
    await expect(
      createUgcReport({
        supabase: supabase as never,
        reporterUserId: "user-1",
        tenantId: "tenant-a",
        report: {
          kind: "content",
          contentType: "report",
          targetId: "r1",
          reason: "other",
          details: "Misleading site photo",
        },
      }),
    ).resolves.toEqual({ ok: true, ticket });
  });
});

describe("listOwnUgcReports", () => {
  it("returns only UGC-prefixed tickets", async () => {
    const supabase = {
      from: vi.fn(() =>
        chain({
          data: [
            { id: "1", subject: "UGC report: user u2", status: "open", created_at: "a" },
            { id: "2", subject: "Billing question", status: "open", created_at: "b" },
          ],
          error: null,
        }),
      ),
    };
    await expect(listOwnUgcReports(supabase as never, "user-1")).resolves.toEqual({
      ok: true,
      reports: [{ id: "1", subject: "UGC report: user u2", status: "open", created_at: "a" }],
    });
  });
});
