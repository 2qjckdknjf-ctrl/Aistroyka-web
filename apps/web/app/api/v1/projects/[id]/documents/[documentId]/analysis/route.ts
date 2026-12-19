/**
 * GET/POST /api/v1/projects/:id/documents/:documentId/analysis
 * Advisory reading of the uploaded original. Never technical acceptance.
 * GET = cheap heuristic/text extract. POST may include image vision.
 */

import { NextResponse } from "next/server";
import { createClientFromRequest } from "@/lib/supabase/server";
import {
  getTenantContextFromRequest,
  requireTenant,
  TenantRequiredError,
  TenantForbiddenError,
} from "@/lib/tenant";
import { isUuid } from "@/lib/platform/ai/media-path-tenant-guard";
import { analyzeProjectDocument } from "@/lib/domain/documents/document-analysis.service";

export const dynamic = "force-dynamic";

async function handle(
  request: Request,
  context: { params: Promise<{ id: string; documentId: string }> },
  includeVision: boolean
) {
  const { id: projectId, documentId } = await context.params;
  if (!isUuid(projectId) || !isUuid(documentId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  let ctx;
  try {
    ctx = await getTenantContextFromRequest(request);
    requireTenant(ctx);
  } catch (error) {
    if (error instanceof TenantRequiredError || error instanceof TenantForbiddenError) {
      return NextResponse.json(
        { error: error.message },
        { status: error instanceof TenantForbiddenError ? 403 : 401 }
      );
    }
    throw error;
  }

  const supabase = await createClientFromRequest(request);
  const result = await analyzeProjectDocument(supabase, ctx, projectId, documentId, {
    includeVision,
  });
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ data: result.data });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; documentId: string }> }
) {
  return handle(request, context, false);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; documentId: string }> }
) {
  let includeVision = true;
  try {
    const body = (await request.json()) as { include_vision?: unknown };
    if (body && body.include_vision === false) includeVision = false;
  } catch {
    includeVision = true;
  }
  return handle(request, context, includeVision);
}
