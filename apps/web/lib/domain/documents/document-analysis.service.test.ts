import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TenantContext } from "@/lib/tenant/tenant.types";

vi.mock("@/lib/domain/projects/project.repository", () => ({
  getById: vi.fn(),
}));
vi.mock("@/lib/domain/documents/document.repository", () => ({
  getById: vi.fn(),
}));
vi.mock("@/lib/platform/media/private-original-download", () => ({
  downloadPrivateOriginal: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({
  getAdminClient: vi.fn(),
}));
vi.mock("@/lib/config/server", () => ({
  isAnyVisionProviderConfigured: vi.fn(),
  getConfiguredVisionProviders: vi.fn(() => ["openai"]),
}));
vi.mock("@/lib/platform/ai-usage/ai-usage.service", () => ({
  checkQuota: vi.fn(),
  estimateMaxVisionCostUsd: vi.fn(() => 0.01),
}));
vi.mock("@/lib/platform/ai/ai.service", () => ({
  analyzeImage: vi.fn(),
  AIPolicyBlockedError: class AIPolicyBlockedError extends Error {},
  AIVisionFailedError: class AIVisionFailedError extends Error {},
}));

const { getById: getProjectById } = await import("@/lib/domain/projects/project.repository");
const { getById: getDocumentById } = await import("@/lib/domain/documents/document.repository");
const { downloadPrivateOriginal } = await import("@/lib/platform/media/private-original-download");
const { analyzeProjectDocument } = await import("./document-analysis.service");

const tenantId = "11111111-1111-4111-8111-111111111111";
const projectId = "22222222-2222-4222-8222-222222222222";
const documentId = "33333333-3333-4333-8333-333333333333";

const ctx: TenantContext = {
  tenantId,
  userId: "44444444-4444-4444-8444-444444444444",
  role: "admin",
  subscriptionTier: "pro",
  clientProfile: "web",
  traceId: "trace-doc",
};

function pdfBlob(text: string): Blob {
  return new Blob([`%PDF-1.1\nBT (${text}) Tj ET\n%%EOF\n`], { type: "application/pdf" });
}

describe("analyzeProjectDocument", () => {
  const supabase = {
    storage: { from: vi.fn() },
  } as never;

  beforeEach(() => {
    vi.mocked(getProjectById).mockResolvedValue({ id: projectId } as never);
    vi.mocked(getDocumentById).mockResolvedValue({
      id: documentId,
      tenant_id: tenantId,
      project_id: projectId,
      title: "Site note",
      description: "Kitchen finish",
      object_path: `${tenantId}/${projectId}/documents/file.pdf`,
    } as never);
    vi.mocked(downloadPrivateOriginal).mockResolvedValue({
      data: pdfBlob("Bathroom plumbing"),
      error: null,
    });
  });

  it("returns advisory heuristic observations from PDF text", async () => {
    const result = await analyzeProjectDocument(supabase, ctx, projectId, documentId);
    expect("data" in result).toBe(true);
    if (!("data" in result)) return;
    expect(result.data.status).toBe("advisory");
    expect(result.data.human_review_required).toBe(true);
    expect(result.data.file_kind).toBe("pdf");
    expect(result.data.observations.some((item) => item.label === "Bathroom")).toBe(true);
    expect(result.data.observations.some((item) => item.label === "Plumbing")).toBe(true);
    expect(JSON.stringify(result.data)).not.toMatch(/margin|unit_cost|profitability/);
  });

  it("denies stakeholder access", async () => {
    const result = await analyzeProjectDocument(
      supabase,
      { ...ctx, role: "stakeholder" },
      projectId,
      documentId
    );
    expect(result).toEqual({ error: "Insufficient rights", status: 403 });
  });

  it("marks missing files unknown without inventing content", async () => {
    vi.mocked(getDocumentById).mockResolvedValue({
      id: documentId,
      tenant_id: tenantId,
      project_id: projectId,
      title: "Draft",
      object_path: null,
    } as never);
    const result = await analyzeProjectDocument(supabase, ctx, projectId, documentId);
    expect("data" in result).toBe(true);
    if (!("data" in result)) return;
    expect(result.data.status).toBe("unknown");
    expect(result.data.reason).toBe("file_missing");
  });
});
