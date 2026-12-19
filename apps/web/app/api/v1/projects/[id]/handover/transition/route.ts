/**
 * POST /api/v1/projects/:id/handover/transition
 */

import { NextResponse } from "next/server";
import { createClientFromRequest } from "@/lib/supabase/server";
import {
  getTenantContextFromRequest,
  requireTenant,
  TenantRequiredError,
  TenantForbiddenError,
} from "@/lib/tenant";
import { transitionHandover } from "@/lib/domain/project-handover/project-handover.service";
import type {
  HandoverReadinessOutcome,
  ProjectHandoverStatus,
} from "@/lib/domain/project-handover/project-handover.types";

export const dynamic = "force-dynamic";

const OUTCOMES: readonly HandoverReadinessOutcome[] = ["READY", "BLOCKED", "UNKNOWN"];

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await context.params;
  if (!projectId) return NextResponse.json({ error: "Missing project id" }, { status: 400 });

  let ctx: Awaited<ReturnType<typeof getTenantContextFromRequest>>;
  try {
    ctx = await getTenantContextFromRequest(request);
  } catch (e) {
    if (e instanceof TenantForbiddenError) return NextResponse.json({ error: e.message }, { status: 403 });
    throw e;
  }
  try {
    requireTenant(ctx);
  } catch (e) {
    if (e instanceof TenantRequiredError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const toStatus = body.to_status as ProjectHandoverStatus;
  const note = typeof body.note === "string" ? body.note : null;

  const rawOutcome = typeof body.expected_outcome === "string" ? body.expected_outcome : null;
  const rawCheckedAt = typeof body.expected_checked_at === "string" ? body.expected_checked_at : null;
  const rawFingerprint = typeof body.expected_fingerprint === "string" ? body.expected_fingerprint.trim() : "";
  let expectedReadiness: {
    checkedAt: string;
    outcome: HandoverReadinessOutcome;
    fingerprint?: string;
  } | null = null;
  if (rawOutcome || rawCheckedAt || rawFingerprint) {
    if (!rawOutcome || !(OUTCOMES as readonly string[]).includes(rawOutcome)) {
      return NextResponse.json({ error: "Invalid expected_outcome" }, { status: 400 });
    }
    if (!rawCheckedAt || Number.isNaN(Date.parse(rawCheckedAt))) {
      return NextResponse.json({ error: "Invalid expected_checked_at" }, { status: 400 });
    }
    expectedReadiness = {
      checkedAt: rawCheckedAt,
      outcome: rawOutcome as HandoverReadinessOutcome,
      fingerprint: rawFingerprint || undefined,
    };
  }

  const supabase = await createClientFromRequest(request);
  const { ok, error, code, readiness } = await transitionHandover(
    supabase,
    ctx,
    projectId,
    toStatus,
    note,
    expectedReadiness
  );
  if (error === "Insufficient rights") return NextResponse.json({ error }, { status: 403 });
  if (!ok && code === "STALE_READINESS") {
    return NextResponse.json(
      { error: error || "Stale readiness", code, readiness: readiness ?? null },
      { status: 409 }
    );
  }
  if (!ok) return NextResponse.json({ error: error || "Transition failed" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
