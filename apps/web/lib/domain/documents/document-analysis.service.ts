/**
 * Advisory document analysis for contractor managers.
 * Reuses heuristic extraction and the existing vision service.
 * Result is never technical acceptance, estimate, or customer-finance data.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { TenantContext } from "@/lib/tenant/tenant.types";
import { canManageProjects, canReadProjects } from "@/lib/tenant/tenant.policy";
import { getById as getProjectById } from "@/lib/domain/projects/project.repository";
import { getById as getDocumentById } from "@/lib/domain/documents/document.repository";
import { inspectMediaPathScope } from "@/lib/platform/ai/media-path-tenant-guard";
import { downloadPrivateOriginal } from "@/lib/platform/media/private-original-download";
import { MEDIA_BUCKET } from "@/lib/platform/ai/media-bucket.constants";
import {
  extractHeuristicObservations,
  type HeuristicObservationDraft,
} from "@/lib/domain/preproject-extraction/heuristic-extractor";
import { assertCustomerFinanceSafePayload } from "@/lib/security/customer-finance-guard";
import {
  analyzeImage,
  AIPolicyBlockedError,
  AIVisionFailedError,
} from "@/lib/platform/ai/ai.service";
import { getAdminClient } from "@/lib/supabase/admin";
import { getConfiguredVisionProviders, isAnyVisionProviderConfigured } from "@/lib/config/server";
import { checkQuota, estimateMaxVisionCostUsd } from "@/lib/platform/ai-usage/ai-usage.service";
import {
  classifyDocumentFile,
  extractDocumentFileText,
  type DocumentFileKind,
} from "./document-analysis.extract";

export type DocumentAnalysisStatus = "advisory" | "unknown" | "failed";

export type DocumentAnalysisVision = {
  stage: string;
  risk_level: string;
  detected_issues: string[];
  recommendations: string[];
};

export type DocumentAnalysisResult = {
  document_id: string;
  project_id: string;
  status: DocumentAnalysisStatus;
  reason: string | null;
  human_review_required: true;
  file_kind: DocumentFileKind;
  file_readable: boolean;
  source: "image_vision" | "extracted_text" | "metadata_only";
  observations: HeuristicObservationDraft[];
  vision: DocumentAnalysisVision | null;
};

export type DocumentAnalysisError = {
  error: string;
  status: number;
};

const MAX_BYTES = 25 * 1024 * 1024;

function metadataText(doc: {
  title: string;
  description?: string | null;
  object_path?: string | null;
}): string {
  return [doc.title, doc.description ?? "", doc.object_path?.split("/").pop() ?? ""]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n");
}

async function runImageVision(input: {
  supabase: SupabaseClient;
  ctx: TenantContext;
  projectId: string;
  bucketRelativePath: string;
  includeVision: boolean;
}): Promise<{
  vision: DocumentAnalysisVision | null;
  status: DocumentAnalysisStatus;
  reason: string | null;
}> {
  if (!input.includeVision) {
    return { vision: null, status: "unknown", reason: "vision_not_requested" };
  }
  const admin = getAdminClient();
  if (!admin) {
    return { vision: null, status: "unknown", reason: "vision_admin_unavailable" };
  }
  if (!isAnyVisionProviderConfigured()) {
    return { vision: null, status: "unknown", reason: "vision_provider_unconfigured" };
  }
  const quotaMsg = await checkQuota(
    admin,
    input.ctx.tenantId,
    estimateMaxVisionCostUsd(getConfiguredVisionProviders(), input.ctx.subscriptionTier ?? "free")
  );
  if (quotaMsg) {
    return { vision: null, status: "unknown", reason: "vision_quota_exceeded" };
  }
  if (
    input.bucketRelativePath.includes("..") ||
    input.bucketRelativePath.includes("\\") ||
    input.bucketRelativePath.startsWith("/")
  ) {
    return { vision: null, status: "unknown", reason: "vision_source_unavailable" };
  }
  const signed = await input.supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(input.bucketRelativePath, 60);
  if (signed.error || !signed.data?.signedUrl) {
    return { vision: null, status: "unknown", reason: "vision_source_unavailable" };
  }
  try {
    const result = await analyzeImage(
      admin,
      {
        tenantId: input.ctx.tenantId,
        userId: input.ctx.userId,
        subscriptionTier: input.ctx.subscriptionTier ?? "free",
        traceId: input.ctx.traceId ?? null,
      },
      { imageUrl: signed.data.signedUrl, projectId: input.projectId }
    );
    return {
      vision: {
        stage: result.stage,
        risk_level: result.risk_level,
        detected_issues: result.detected_issues,
        recommendations: result.recommendations,
      },
      status: "advisory",
      reason: null,
    };
  } catch (error) {
    if (error instanceof AIPolicyBlockedError) {
      return { vision: null, status: "unknown", reason: "vision_policy_blocked" };
    }
    if (error instanceof AIVisionFailedError) {
      return { vision: null, status: "unknown", reason: "vision_provider_failed" };
    }
    return { vision: null, status: "unknown", reason: "vision_failed" };
  }
}

function unknownResult(
  documentId: string,
  projectId: string,
  fileKind: DocumentFileKind,
  reason: string,
  extra?: Partial<DocumentAnalysisResult>
): DocumentAnalysisResult {
  return {
    document_id: documentId,
    project_id: projectId,
    status: "unknown",
    reason,
    human_review_required: true,
    file_kind: fileKind,
    file_readable: extra?.file_readable ?? false,
    source: extra?.source ?? "metadata_only",
    observations: extra?.observations ?? [],
    vision: extra?.vision ?? null,
  };
}

export async function analyzeProjectDocument(
  supabase: SupabaseClient,
  ctx: TenantContext,
  projectId: string,
  documentId: string,
  opts?: { includeVision?: boolean }
): Promise<{ data: DocumentAnalysisResult } | DocumentAnalysisError> {
  if (!ctx.tenantId || !ctx.userId) return { error: "Tenant required", status: 401 };
  if (ctx.role === "stakeholder" || ctx.clientProfile === "ios_customer") {
    return { error: "Insufficient rights", status: 403 };
  }
  if (!canReadProjects(ctx) || !canManageProjects(ctx)) {
    return { error: "Insufficient rights", status: 403 };
  }

  const project = await getProjectById(supabase, projectId, ctx.tenantId);
  if (!project) return { error: "Project not found", status: 404 };
  const doc = await getDocumentById(supabase, documentId, ctx.tenantId);
  if (!doc || doc.project_id !== projectId) return { error: "Document not found", status: 404 };
  if (!doc.object_path) {
    return {
      data: unknownResult(documentId, projectId, "unsupported", "file_missing"),
    };
  }

  const path = inspectMediaPathScope(doc.object_path, ctx.tenantId);
  if (
    path.kind === "denied" ||
    (path.kind === "project_prefix_candidate" && path.projectIdCandidate !== projectId) ||
    (path.kind === "tenant_prefixed" &&
      !path.bucketRelativePath.startsWith(`${ctx.tenantId}/${projectId}/documents/`))
  ) {
    return { error: "Document not found", status: 404 };
  }

  const downloaded = await downloadPrivateOriginal(supabase, path.bucketRelativePath, MAX_BYTES);
  if (downloaded.error || !downloaded.data) {
    return { error: "Document unavailable", status: downloaded.error?.status ?? 503 };
  }

  const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
  const fileKind = classifyDocumentFile(doc.object_path, downloaded.data.type);
  const extracted = extractDocumentFileText(fileKind, bytes);
  const combinedText = [metadataText(doc), extracted.text].filter(Boolean).join("\n");
  const observations = extractHeuristicObservations(combinedText);

  let vision: DocumentAnalysisVision | null = null;
  let source: DocumentAnalysisResult["source"] = extracted.fileReadable
    ? "extracted_text"
    : "metadata_only";
  let status: DocumentAnalysisStatus = extracted.fileReadable || fileKind === "image" ? "advisory" : "unknown";
  let reason: string | null = extracted.fileReadable ? null : "file_content_unreadable";

  if (fileKind === "image") {
    source = "image_vision";
    const visionOutcome = await runImageVision({
      supabase,
      ctx,
      projectId,
      bucketRelativePath: path.bucketRelativePath,
      includeVision: opts?.includeVision === true,
    });
    vision = visionOutcome.vision;
    status = visionOutcome.status;
    reason = visionOutcome.reason;
  }

  const payload: DocumentAnalysisResult = {
    document_id: documentId,
    project_id: projectId,
    status,
    reason,
    human_review_required: true,
    file_kind: fileKind,
    file_readable: extracted.fileReadable,
    source,
    observations,
    vision,
  };
  const finance = assertCustomerFinanceSafePayload(payload);
  if (!finance.ok) {
    return { error: "Unsafe analysis payload", status: 500 };
  }
  return { data: payload };
}
