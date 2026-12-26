import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createUgcReport,
  listOwnUgcReports,
  listSupportTicketsForUser,
  loadSupportTicketForReader,
  userBelongsToTenant,
} from "./ugc-report.service";

const getAdminClient = vi.fn();
const hasMinRole = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({
  getAdminClient: () => getAdminClient(),
}));

vi.mock("@/lib/auth/tenant", () => ({
  hasMinRole: (...args: unknown[]) => hasMinRole(...args),
}));

function chain(
  result: { data: unknown; error: unknown } | ((filters: Record<string, unknown>) => { data: unknown; error: unknown }),
) {
  const api: Record<string, unknown> = {};
  const filters: Record<string, unknown> = {};
  const self = () => api;
  const resolve = () => (typeof result === "function" ? result(filters) : result);
  api.select = vi.fn(self);
  api.insert = vi.fn(self);
  api.eq = vi.fn((column: string, value: unknown) => {
    filters[column] = value;
    return api;
  });
  api.order = vi.fn(self);
  api.maybeSingle = vi.fn(async () => resolve());
  api.single = vi.fn(async () => resolve());
  api.then = (onFulfilled: (value: unknown) => unknown) => Promise.resolve(resolve()).then(onFulfilled);
  return api;
}

describe("createUgcReport", () => {
  beforeEach(() => {
    getAdminClient.mockReset();
    hasMinRole.mockReset();
    getAdminClient.mockReturnValue(null);
  });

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

  it("lets an unmirrored owner report a workspace member", async () => {
    const ticket = { id: "t1", subject: "UGC report: user member-2", status: "open", created_at: "now" };
    const session = {
      from: vi.fn((table: string) => {
        if (table === "tenants") {
          return chain((filters) => ({
            data: filters.user_id === "owner-1" ? { id: "tenant-a" } : null,
            error: null,
          }));
        }
        if (table === "tenant_members") return chain({ data: null, error: null });
        if (table === "support_tickets") return chain({ data: ticket, error: null });
        if (table === "support_ticket_messages") return chain({ data: { id: "m1" }, error: null });
        return chain({ data: null, error: null });
      }),
    };
    const admin = {
      from: vi.fn((table: string) => {
        if (table === "tenants") return chain({ data: null, error: null });
        if (table === "tenant_members") return chain({ data: { user_id: "member-2" }, error: null });
        return chain({ data: null, error: null });
      }),
    };
    getAdminClient.mockReturnValue(admin);
    await expect(
      createUgcReport({
        supabase: session as never,
        reporterUserId: "owner-1",
        tenantId: "tenant-a",
        report: { kind: "user", targetUserId: "member-2", reason: "spam", details: "Spam account" },
      }),
    ).resolves.toEqual({ ok: true, ticket });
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

describe("userBelongsToTenant", () => {
  beforeEach(() => {
    getAdminClient.mockReset();
    getAdminClient.mockReturnValue(null);
  });

  it("uses a privileged lookup when the reporter owns the workspace", async () => {
    const session = {
      from: vi.fn((table: string) => {
        if (table === "tenants") {
          return chain((filters) => ({
            data: filters.user_id === "owner-1" ? { id: "tenant-a" } : null,
            error: null,
          }));
        }
        return chain({ data: null, error: null });
      }),
    };
    const admin = {
      from: vi.fn((table: string) => {
        if (table === "tenant_members") return chain({ data: { user_id: "member-2" }, error: null });
        return chain({ data: null, error: null });
      }),
    };
    getAdminClient.mockReturnValue(admin);
    await expect(userBelongsToTenant(session as never, "tenant-a", "member-2", "owner-1")).resolves.toBe(true);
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

describe("listSupportTicketsForUser", () => {
  beforeEach(() => {
    getAdminClient.mockReset();
    hasMinRole.mockReset();
  });

  it("adds workspace UGC reports for tenant reviewers", async () => {
    hasMinRole.mockResolvedValue(true);
    const own = {
      id: "own-1",
      subject: "Billing question",
      status: "open",
      priority: "normal",
      tenant_id: "tenant-a",
      created_at: "a",
      updated_at: "a",
      last_reply_at: "a",
    };
    const reported = {
      id: "ugc-1",
      subject: "UGC report: user admin-2",
      status: "open",
      priority: "high",
      tenant_id: "tenant-a",
      created_at: "b",
      updated_at: "b",
      last_reply_at: "b",
    };
    const accused = {
      id: "ugc-2",
      subject: "UGC report: user owner-1",
      status: "open",
      priority: "high",
      tenant_id: "tenant-a",
      created_at: "c",
      updated_at: "c",
      last_reply_at: "c",
    };
    const session = {
      from: vi.fn(() => chain({ data: [own], error: null })),
    };
    const admin = {
      from: vi.fn(() => chain({ data: [own, reported, accused], error: null })),
    };
    getAdminClient.mockReturnValue(admin);
    await expect(listSupportTicketsForUser(session as never, "owner-1", "tenant-a")).resolves.toEqual({
      ok: true,
      tickets: [reported, own],
    });
  });
});

describe("loadSupportTicketForReader", () => {
  beforeEach(() => {
    getAdminClient.mockReset();
    hasMinRole.mockReset();
  });

  it("lets a tenant admin open another member UGC report", async () => {
    hasMinRole.mockResolvedValue(true);
    const session = {
      from: vi.fn(() => chain({ data: null, error: null })),
    };
    const ticket = {
      id: "ugc-1",
      requester_user_id: "member-1",
      subject: "UGC report: user admin-2",
      tenant_id: "tenant-a",
    };
    getAdminClient.mockReturnValue({
      from: vi.fn(() => chain({ data: ticket, error: null })),
    });
    await expect(loadSupportTicketForReader(session as never, "owner-1", "ugc-1")).resolves.toEqual({
      ok: true,
      ticket,
      viaAdmin: true,
    });
  });

  it("hides a UGC report from the accused admin", async () => {
    hasMinRole.mockResolvedValue(true);
    const session = {
      from: vi.fn(() => chain({ data: null, error: null })),
    };
    getAdminClient.mockReturnValue({
      from: vi.fn(() =>
        chain({
          data: {
            id: "ugc-1",
            requester_user_id: "member-1",
            subject: "UGC report: user admin-2",
            tenant_id: "tenant-a",
          },
          error: null,
        }),
      ),
    });
    await expect(loadSupportTicketForReader(session as never, "admin-2", "ugc-1")).resolves.toEqual({ ok: false });
  });
});
