import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const projectId = "22222222-2222-4222-8222-222222222222";
const documentId = "33333333-3333-4333-8333-333333333333";

const getTenantContextFromRequest = vi.fn();
const requireTenant = vi.fn();
const analyzeProjectDocument = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClientFromRequest: vi.fn().mockResolvedValue({}),
}));
vi.mock("@/lib/tenant", () => ({
  getTenantContextFromRequest: (...args: unknown[]) => getTenantContextFromRequest(...args),
  requireTenant: (...args: unknown[]) => requireTenant(...args),
  TenantRequiredError: class TenantRequiredError extends Error {},
  TenantForbiddenError: class TenantForbiddenError extends Error {},
}));
vi.mock("@/lib/domain/documents/document-analysis.service", () => ({
  analyzeProjectDocument: (...args: unknown[]) => analyzeProjectDocument(...args),
}));

describe("document analysis route", () => {
  beforeEach(() => {
    getTenantContextFromRequest.mockResolvedValue({
      tenantId: "11111111-1111-4111-8111-111111111111",
      userId: "44444444-4444-4444-8444-444444444444",
      role: "admin",
    });
    requireTenant.mockImplementation(() => undefined);
    analyzeProjectDocument.mockResolvedValue({
      data: { document_id: documentId, status: "advisory", human_review_required: true },
    });
  });

  it("GET runs heuristic analysis without vision", async () => {
    const res = await GET(new Request("https://test/analysis"), {
      params: Promise.resolve({ id: projectId, documentId }),
    });
    expect(res.status).toBe(200);
    expect(analyzeProjectDocument).toHaveBeenCalledWith(
      {},
      expect.any(Object),
      projectId,
      documentId,
      { includeVision: false }
    );
  });

  it("POST requests vision by default", async () => {
    const res = await POST(
      new Request("https://test/analysis", { method: "POST", body: "{}" }),
      { params: Promise.resolve({ id: projectId, documentId }) }
    );
    expect(res.status).toBe(200);
    expect(analyzeProjectDocument).toHaveBeenCalledWith(
      {},
      expect.any(Object),
      projectId,
      documentId,
      { includeVision: true }
    );
  });

  it("rejects non-uuid ids", async () => {
    const res = await GET(new Request("https://test/analysis"), {
      params: Promise.resolve({ id: "bad", documentId }),
    });
    expect(res.status).toBe(400);
  });
});
