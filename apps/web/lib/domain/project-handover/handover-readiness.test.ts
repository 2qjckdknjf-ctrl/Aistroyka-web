import { describe, expect, it, vi, beforeEach } from "vitest";
import { computeHandoverReadiness } from "./handover-readiness";
import * as summaryRepo from "@/lib/domain/projects/project-summary.repository";
import * as defectRepo from "@/lib/domain/defects/defects.repository";

vi.mock("@/lib/domain/projects/project-summary.repository", () => ({
  getProjectSummary: vi.fn(),
}));

vi.mock("@/lib/domain/defects/defects.repository", () => ({
  countBlockingOpen: vi.fn(),
}));

function buildSupabaseMock(opts?: {
  docsError?: boolean;
  coError?: boolean;
  discError?: boolean;
  reqError?: boolean;
  /** Total act rows (any status). */
  actTotal?: number;
  /** Accepted act rows. */
  actAccepted?: number;
  actError?: boolean;
  /** Historical approved events for acts. */
  priorApprovedEvents?: number;
}) {
  const ok = (count = 0) => ({ count, error: null });
  const fail = { count: null, error: { message: "source failed" } };
  const actTotal = opts?.actTotal ?? 1;
  const actAccepted = opts?.actAccepted ?? 1;
  const priorApproved = opts?.priorApprovedEvents ?? (actAccepted > 0 ? 1 : 0);
  const actIds = Array.from({ length: actTotal }, (_, i) => ({ id: `act-${i + 1}` }));

  const chainIn = (error: boolean, count = 0) => ({
    select: () => ({
      eq: () => ({
        eq: () => ({
          in: () => Promise.resolve(error ? fail : ok(count)),
          // Protocol queries: .eq("type", …) then optional .in(status) or await for id list
          eq: () => ({
            then: (onFulfilled: (v: unknown) => unknown) =>
              Promise.resolve(
                opts?.actError
                  ? { data: null, error: { message: "fail" }, count: null }
                  : { data: actIds, error: null, count: actTotal }
              ).then(onFulfilled),
            in: () => Promise.resolve(opts?.actError ? fail : ok(actAccepted)),
          }),
        }),
      }),
    }),
  });
  const chain4eq = (error: boolean) => ({
    select: () => ({
      eq: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => Promise.resolve(error ? fail : ok(0)),
          }),
        }),
      }),
    }),
  });
  const eventsChain = {
    select: () => ({
      eq: () => ({
        eq: () => ({
          in: () => Promise.resolve(ok(priorApproved)),
        }),
      }),
    }),
  };
  return {
    from: (name: string) => {
      if (name === "project_client_requests") return chain4eq(Boolean(opts?.reqError));
      if (name === "project_documents") return chainIn(Boolean(opts?.docsError));
      if (name === "project_change_orders") return chainIn(Boolean(opts?.coError));
      if (name === "project_stakeholder_discussions") return chainIn(Boolean(opts?.discError));
      if (name === "project_document_events") return eventsChain;
      return chainIn(false);
    },
  };
}

describe("computeHandoverReadiness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(summaryRepo.getProjectSummary).mockResolvedValue({
      overdueMilestonesCount: 0,
      openIssuesCount: 0,
      pendingReportApprovalsCount: 0,
      unavailableSources: [],
    } as never);
  });

  it("adds blocking_punch_defects when open blocking defects exist", async () => {
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(2);
    const supabase = buildSupabaseMock() as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    const b = r.blockers.find((x) => x.code === "blocking_punch_defects");
    expect(b).toBeDefined();
    expect(b?.count).toBe(2);
    expect(b?.href).toContain("tab=defects");
    expect(r.ready).toBe(false);
    expect(r.outcome).toBe("BLOCKED");
    expect(r.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(r.fingerprint).toContain("BLOCKED");
  });

  it("is ready when no blockers including defects and required protocol accepted", async () => {
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(0);
    const supabase = buildSupabaseMock({ actTotal: 1, actAccepted: 1 }) as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    expect(r.ready).toBe(true);
    expect(r.outcome).toBe("READY");
    expect(r.blockers).toHaveLength(0);
  });

  it("T01: defect count source failure yields UNKNOWN, not READY/zero blockers", async () => {
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(null);
    const supabase = buildSupabaseMock() as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    expect(r.ready).toBe(false);
    expect(r.outcome).toBe("UNKNOWN");
    const b = r.blockers.find((x) => x.code === "blocking_punch_defects_unavailable");
    expect(b).toBeDefined();
    expect(b?.severity).toBe("blocking");
  });

  it("T01: documents count source failure yields UNKNOWN", async () => {
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(0);
    const supabase = buildSupabaseMock({ docsError: true }) as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    expect(r.ready).toBe(false);
    expect(r.outcome).toBe("UNKNOWN");
    expect(r.blockers.some((x) => x.code === "documents_status_unavailable")).toBe(true);
  });

  it("keeps BLOCKED when defects exist and sources are available", async () => {
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(1);
    const supabase = buildSupabaseMock() as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    expect(r.outcome).toBe("BLOCKED");
    expect(r.ready).toBe(false);
  });

  it("T17: never-created required act blocks even when open-document count is zero", async () => {
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(0);
    const supabase = buildSupabaseMock({ actTotal: 0, actAccepted: 0, priorApprovedEvents: 0 }) as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    expect(r.ready).toBe(false);
    expect(r.outcome).toBe("BLOCKED");
    expect(r.blockers.some((x) => x.code === "required_protocol_never_created")).toBe(true);
    expect(r.blockers.some((x) => x.code === "documents_not_final")).toBe(false);
  });

  it("T10: draft-only WIP does not emit documents_not_final (drafts excluded from open blockers)", async () => {
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(0);
    const supabase = buildSupabaseMock({ actTotal: 1, actAccepted: 1 }) as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    expect(r.blockers.some((x) => x.code === "documents_not_final")).toBe(false);
    expect(r.ready).toBe(true);
  });

  it("T09: physicalReady can be true while handover stays BLOCKED without required inspection/protocol", async () => {
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(0);
    const supabase = buildSupabaseMock({ actTotal: 0, actAccepted: 0, priorApprovedEvents: 0 }) as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    expect(r.physicalReady).toBe(true);
    expect(r.ready).toBe(false);
    expect(r.outcome).toBe("BLOCKED");
    expect(r.blockers.some((x) => x.code === "required_protocol_never_created")).toBe(true);
  });

  it("T01: summary milestone/issue/report source failure yields UNKNOWN", async () => {
    vi.mocked(summaryRepo.getProjectSummary).mockResolvedValue({
      overdueMilestonesCount: 0,
      openIssuesCount: 0,
      pendingReportApprovalsCount: 0,
      unavailableSources: ["milestones", "open_issues", "pending_reports"],
    } as never);
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(0);
    const supabase = buildSupabaseMock({ actTotal: 1, actAccepted: 1 }) as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    expect(r.ready).toBe(false);
    expect(r.outcome).toBe("UNKNOWN");
    expect(r.physicalReady).toBe(false);
    expect(r.blockers.some((x) => x.code === "milestones_status_unavailable")).toBe(true);
    expect(r.blockers.some((x) => x.code === "open_issues_status_unavailable")).toBe(true);
    expect(r.blockers.some((x) => x.code === "pending_reports_status_unavailable")).toBe(true);
  });

  it("T09: open issues keep physicalReady false", async () => {
    vi.mocked(summaryRepo.getProjectSummary).mockResolvedValue({
      overdueMilestonesCount: 0,
      openIssuesCount: 2,
      pendingReportApprovalsCount: 0,
      unavailableSources: [],
    } as never);
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(0);
    const supabase = buildSupabaseMock({ actTotal: 1, actAccepted: 1 }) as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    expect(r.physicalReady).toBe(false);
    expect(r.ready).toBe(false);
  });

  it("T15: revoked prior acceptance blocks with required_protocol_revoked", async () => {
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(0);
    const supabase = buildSupabaseMock({
      actTotal: 1,
      actAccepted: 0,
      priorApprovedEvents: 1,
    }) as never;
    const r = await computeHandoverReadiness(supabase, "p1", "t1");
    expect(r.ready).toBe(false);
    expect(r.outcome).toBe("BLOCKED");
    expect(r.blockers.some((x) => x.code === "required_protocol_revoked")).toBe(true);
  });
});
