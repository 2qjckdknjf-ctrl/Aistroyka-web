import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TenantContext } from "@/lib/tenant/tenant.types";

vi.mock("@/lib/domain/projects/project.repository", () => ({
  getById: vi.fn(),
}));
vi.mock("@/lib/observability/audit.service", () => ({
  emitAudit: vi.fn(async () => undefined),
}));

import { getById } from "@/lib/domain/projects/project.repository";
import {
  createAcceptanceRecord,
  listAcceptanceRecords,
  acceptanceErrorStatus,
  gateAcceptanceAccess,
} from "./acceptance-records.service";

const ctx = (role: TenantContext["role"]): TenantContext =>
  ({ tenantId: "t1", userId: "u1", role, subscriptionTier: "pro", clientProfile: "web" }) as TenantContext;

function fakeSupabase(opts: { front?: { id: string } | null; inserted?: unknown }) {
  const insert = vi.fn(() => ({
    select: () => ({ single: async () => ({ data: opts.inserted ?? { id: "r1" }, error: null }) }),
  }));
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq"]) chain[m] = () => chain;
  chain.maybeSingle = async () => ({ data: opts.front ?? null, error: null });
  const from = vi.fn(() => ({ ...chain, insert }));
  return { client: { from } as never, insert, from };
}

function fakeListSupabase(error: { message?: string; code?: string } | null) {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order"]) chain[m] = () => chain;
  chain.limit = async () => ({ data: error ? null : [], error });
  return { from: vi.fn(() => chain) } as never;
}

const frontBody = {
  kind: "front_loss",
  payload: { front_label: "F", reason: "R", redistribution_note: "N" },
};

describe("acceptance service gates", () => {
  beforeEach(() => {
    vi.mocked(getById).mockResolvedValue({ id: "p1" } as never);
  });

  it("denies stakeholder/portal and viewer writes", () => {
    expect(gateAcceptanceAccess(ctx("stakeholder"), false)).toBe("Portal access not allowed");
    expect(gateAcceptanceAccess(ctx("viewer"), true)).toBe("Insufficient rights");
    expect(gateAcceptanceAccess(ctx("member"), true)).toBeNull();
  });

  it("rejects invalid payload before touching the DB", async () => {
    const { client, insert } = fakeSupabase({});
    const r = await createAcceptanceRecord(client, ctx("member"), "p1", { kind: "front_loss", payload: {} });
    expect(r.error).toBe("front_label required");
    expect(insert).not.toHaveBeenCalled();
    expect(acceptanceErrorStatus(r.error)).toBe(400);
  });

  it("inserts front loss with tenant/project/user binding", async () => {
    const { client, insert } = fakeSupabase({});
    const r = await createAcceptanceRecord(client, ctx("member"), "p1", frontBody);
    expect(r.error).toBe("");
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ tenant_id: "t1", project_id: "p1", kind: "front_loss", created_by: "u1" })
    );
  });

  it("crew return requires an existing front_loss in the project", async () => {
    const missing = fakeSupabase({ front: null });
    const body = {
      kind: "crew_return_confirmation",
      payload: { front_loss_id: "nope", crew_label: "A", returned_on: "2026-12-02" },
    };
    const r = await createAcceptanceRecord(missing.client, ctx("member"), "p1", body);
    expect(r.error).toBe("front_loss_id not found");
    expect(acceptanceErrorStatus(r.error)).toBe(404);
    expect(missing.insert).not.toHaveBeenCalled();

    const present = fakeSupabase({ front: { id: "nope" } });
    const ok = await createAcceptanceRecord(present.client, ctx("member"), "p1", body);
    expect(ok.error).toBe("");
    expect(present.insert).toHaveBeenCalled();
  });

  it("maps a missing acceptance table to SCHEMA_UNAVAILABLE / 503", async () => {
    const listed = await listAcceptanceRecords(
      fakeListSupabase({
        code: "PGRST205",
        message: "Could not find the table 'public.project_acceptance_records' in the schema cache",
      }),
      ctx("member"),
      "p1"
    );
    expect(listed.error).toBe("SCHEMA_UNAVAILABLE");
    expect(acceptanceErrorStatus(listed.error)).toBe(503);

    const insert = vi.fn(() => ({
      select: () => ({
        single: async () => ({
          data: null,
          error: { code: "42P01", message: "relation \"project_acceptance_records\" does not exist" },
        }),
      }),
    }));
    const created = await createAcceptanceRecord({ from: vi.fn(() => ({ insert })) } as never, ctx("member"), "p1", frontBody);
    expect(created.error).toBe("SCHEMA_UNAVAILABLE");
    expect(acceptanceErrorStatus(created.error)).toBe(503);
  });

  it("crew return maps a missing acceptance table during front lookup to 503", async () => {
    const chain: Record<string, unknown> = {};
    for (const m of ["select", "eq"]) chain[m] = () => chain;
    chain.maybeSingle = async () => ({
      data: null,
      error: { code: "PGRST205", message: "Could not find the table 'public.project_acceptance_records' in the schema cache" },
    });
    const insert = vi.fn();
    const r = await createAcceptanceRecord(
      { from: vi.fn(() => ({ ...chain, insert })) } as never,
      ctx("member"),
      "p1",
      {
        kind: "crew_return_confirmation",
        payload: { front_loss_id: "fl1", crew_label: "A", returned_on: "2026-12-02" },
      }
    );
    expect(r.error).toBe("SCHEMA_UNAVAILABLE");
    expect(acceptanceErrorStatus(r.error)).toBe(503);
    expect(insert).not.toHaveBeenCalled();
  });

  it("404 when project missing; 403 for portal", async () => {
    vi.mocked(getById).mockResolvedValue(null);
    const { client } = fakeSupabase({});
    const r = await createAcceptanceRecord(client, ctx("member"), "p1", frontBody);
    expect(acceptanceErrorStatus(r.error)).toBe(404);
    const p = await createAcceptanceRecord(client, ctx("stakeholder"), "p1", frontBody);
    expect(acceptanceErrorStatus(p.error)).toBe(403);
  });
});
