import { beforeEach, describe, expect, it, vi } from "vitest";
import { transitionHandover } from "./project-handover.service";
import * as repo from "./project-handover.repository";
import * as policy from "./project-handover.policy";
import * as readiness from "./handover-readiness";

vi.mock("./project-handover.repository", () => ({
  getByProject: vi.fn(),
  insertHandover: vi.fn(),
  updateHandover: vi.fn(),
  listEvents: vi.fn(),
  insertEvent: vi.fn(),
  listRecentEventsForTimeline: vi.fn(),
}));

vi.mock("./project-handover.policy", () => ({
  canManageProjectHandover: vi.fn(),
  canReadProjectHandover: vi.fn(),
}));

vi.mock("./handover-readiness", () => ({
  computeHandoverReadiness: vi.fn(),
}));

describe("project-handover.service", () => {
  const ctx = { tenantId: "t1", userId: "u1", role: "owner" } as never;
  const supabase = {} as never;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("transitionHandover rejects when not ready for handover_ready", async () => {
    vi.mocked(policy.canManageProjectHandover).mockResolvedValue(true);
    vi.mocked(repo.getByProject).mockResolvedValue({
      id: "h1",
      project_id: "p1",
      tenant_id: "t1",
      status: "in_progress",
    } as never);
    vi.mocked(readiness.computeHandoverReadiness).mockResolvedValue({
      ready: false,
      outcome: "BLOCKED",
      checkedAt: "2026-11-30T00:00:00.000Z",
      physicalReady: true,
      fingerprint: "BLOCKED|p1|x:blocking:1",
      blockers: [{ code: "x", severity: "blocking", title: "T", detail: "d", count: 1, href: null }],
    });
    const r = await transitionHandover(supabase, ctx, "p1", "handover_ready", null);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("blocked");
    expect(repo.updateHandover).not.toHaveBeenCalled();
  });

  it("transitionHandover rejects UNKNOWN readiness (required source unavailable)", async () => {
    vi.mocked(policy.canManageProjectHandover).mockResolvedValue(true);
    vi.mocked(repo.getByProject).mockResolvedValue({
      id: "h1",
      project_id: "p1",
      tenant_id: "t1",
      status: "in_progress",
    } as never);
    vi.mocked(readiness.computeHandoverReadiness).mockResolvedValue({
      ready: false,
      outcome: "UNKNOWN",
      checkedAt: "2026-11-30T00:00:00.000Z",
      physicalReady: false,
      fingerprint: "UNKNOWN|p0|blocking_punch_defects_unavailable:blocking:0",
      blockers: [
        {
          code: "blocking_punch_defects_unavailable",
          severity: "blocking",
          title: "Blocking punch list unavailable",
          detail: "source failed",
          count: 0,
          href: null,
        },
      ],
    });
    const r = await transitionHandover(supabase, ctx, "p1", "handover_ready", null);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("blocked");
    expect(repo.updateHandover).not.toHaveBeenCalled();
  });

  it("transitionHandover advances when ready", async () => {
    vi.mocked(policy.canManageProjectHandover).mockResolvedValue(true);
    vi.mocked(repo.getByProject).mockResolvedValue({
      id: "h1",
      project_id: "p1",
      tenant_id: "t1",
      status: "in_progress",
    } as never);
    vi.mocked(readiness.computeHandoverReadiness).mockResolvedValue({
      ready: true,
      outcome: "READY",
      checkedAt: "2026-11-30T00:00:00.000Z",
      physicalReady: true,
      fingerprint: "READY|p1|",
      blockers: [],
    });
    vi.mocked(repo.updateHandover).mockResolvedValue(true);
    vi.mocked(repo.insertEvent).mockResolvedValue({} as never);
    const r = await transitionHandover(supabase, ctx, "p1", "handover_ready", null);
    expect(r.ok).toBe(true);
    expect(repo.updateHandover).toHaveBeenCalled();
    expect(repo.insertEvent).toHaveBeenCalled();
  });

  it("T11: rejects stale expected_outcome without overwriting status", async () => {
    vi.mocked(policy.canManageProjectHandover).mockResolvedValue(true);
    vi.mocked(repo.getByProject).mockResolvedValue({
      id: "h1",
      project_id: "p1",
      tenant_id: "t1",
      status: "in_progress",
    } as never);
    vi.mocked(readiness.computeHandoverReadiness).mockResolvedValue({
      ready: false,
      outcome: "BLOCKED",
      checkedAt: "2026-11-30T01:00:00.000Z",
      physicalReady: true,
      fingerprint: "BLOCKED|p1|required_protocol_never_created:blocking:0",
      blockers: [
        {
          code: "required_protocol_never_created",
          severity: "blocking",
          title: "Required completion act missing",
          detail: "missing",
          count: 0,
          href: null,
        },
      ],
    });

    const r = await transitionHandover(supabase, ctx, "p1", "handover_ready", null, {
      checkedAt: "2026-11-30T00:00:00.000Z",
      outcome: "READY",
    });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("STALE_READINESS");
    expect(r.readiness?.outcome).toBe("BLOCKED");
    expect(repo.updateHandover).not.toHaveBeenCalled();
  });

  it("T11: advances when expected_outcome still matches server", async () => {
    vi.mocked(policy.canManageProjectHandover).mockResolvedValue(true);
    vi.mocked(repo.getByProject).mockResolvedValue({
      id: "h1",
      project_id: "p1",
      tenant_id: "t1",
      status: "in_progress",
    } as never);
    vi.mocked(readiness.computeHandoverReadiness).mockResolvedValue({
      ready: true,
      outcome: "READY",
      checkedAt: "2026-11-30T01:00:00.000Z",
      physicalReady: true,
      fingerprint: "READY|p1|",
      blockers: [],
    });
    vi.mocked(repo.updateHandover).mockResolvedValue(true);
    vi.mocked(repo.insertEvent).mockResolvedValue({} as never);

    const r = await transitionHandover(supabase, ctx, "p1", "handover_ready", null, {
      checkedAt: "2026-11-30T00:00:00.000Z",
      outcome: "READY",
      fingerprint: "READY|p1|",
    });
    expect(r.ok).toBe(true);
    expect(repo.updateHandover).toHaveBeenCalled();
  });

  it("T11: rejects same BLOCKED outcome when blocker fingerprint changed", async () => {
    vi.mocked(policy.canManageProjectHandover).mockResolvedValue(true);
    vi.mocked(repo.getByProject).mockResolvedValue({
      id: "h1",
      project_id: "p1",
      tenant_id: "t1",
      status: "in_progress",
    } as never);
    vi.mocked(readiness.computeHandoverReadiness).mockResolvedValue({
      ready: false,
      outcome: "BLOCKED",
      checkedAt: "2026-11-30T01:00:00.000Z",
      physicalReady: true,
      fingerprint: "BLOCKED|p1|required_protocol_never_created:blocking:0",
      blockers: [
        {
          code: "required_protocol_never_created",
          severity: "blocking",
          title: "Required completion act missing",
          detail: "missing",
          count: 0,
          href: null,
        },
      ],
    });

    const r = await transitionHandover(supabase, ctx, "p1", "handover_ready", null, {
      checkedAt: "2026-11-30T00:00:00.000Z",
      outcome: "BLOCKED",
      fingerprint: "BLOCKED|p1|open_defects:blocking:1",
    });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("STALE_READINESS");
    expect(repo.updateHandover).not.toHaveBeenCalled();
  });
});
