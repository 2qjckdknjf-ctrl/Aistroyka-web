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
}) {
  const ok = { count: 0, error: null };
  const fail = { count: null, error: { message: "source failed" } };
  const chainIn = (error: boolean) => ({
    select: () => ({
      eq: () => ({
        eq: () => ({
          in: () => Promise.resolve(error ? fail : ok),
        }),
      }),
    }),
  });
  const chain4eq = (error: boolean) => ({
    select: () => ({
      eq: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => Promise.resolve(error ? fail : ok),
          }),
        }),
      }),
    }),
  });
  return {
    from: (name: string) => {
      if (name === "project_client_requests") return chain4eq(Boolean(opts?.reqError));
      if (name === "project_documents") return chainIn(Boolean(opts?.docsError));
      if (name === "project_change_orders") return chainIn(Boolean(opts?.coError));
      if (name === "project_stakeholder_discussions") return chainIn(Boolean(opts?.discError));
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
  });

  it("is ready when no blockers including defects", async () => {
    vi.mocked(defectRepo.countBlockingOpen).mockResolvedValue(0);
    const supabase = buildSupabaseMock() as never;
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
});
