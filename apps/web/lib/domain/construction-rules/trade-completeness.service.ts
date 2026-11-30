import type { SupabaseClient } from "@supabase/supabase-js";
import { evaluateTradeCompleteness } from "./evaluate-trade-completeness";
import {
  getApprovedTradeCompletenessTemplates,
  getTradeCompletenessTemplateById,
  WATERPROOFING_COMPLETENESS_TEMPLATE_V1,
} from "./waterproofing-completeness.template";
import type {
  CompletenessEvidenceKind,
  CompletenessVerdict,
  EvidenceInventoryItem,
  TradeCompletenessEvaluation,
} from "./trade-completeness.types";

export const WATERPROOFING_TEMPLATE_ID = WATERPROOFING_COMPLETENESS_TEMPLATE_V1.id;

/** T06: covering wet-area work needs a human-ready evaluation — never invent PASS. */
const COVER_BLOCKING_VERDICTS = new Set<CompletenessVerdict>([
  "ABSTAIN",
  "INSUFFICIENT_EVIDENCE",
  "NEEDS_REVIEW",
]);

const WET_AREA_COVER_RE =
  /waterproof|гидроизол|wet[\s_-]?area|мокрая|membrane|мембран|tile\s*cover|покрыт|стяжк|плитк|отделк/i;

export function isWetAreaCoverTask(task: {
  title?: string | null;
  description?: string | null;
}): boolean {
  const text = `${task.title ?? ""}\n${task.description ?? ""}`;
  return WET_AREA_COVER_RE.test(text);
}

export function isWaterproofingCoverBlockedByVerdict(
  verdict: CompletenessVerdict | null | undefined
): boolean {
  if (!verdict) return true;
  return COVER_BLOCKING_VERDICTS.has(verdict);
}

const EVIDENCE_KINDS = new Set<CompletenessEvidenceKind>([
  "contract_scope",
  "work_specification",
  "measured_quantity",
  "calibrated_photo",
  "video_segment",
  "material_datasheet",
  "substrate_prep_record",
  "layer_thickness_record",
  "inspection_checklist",
  "signoff_document",
]);

function isEvidenceKind(value: string): value is CompletenessEvidenceKind {
  return EVIDENCE_KINDS.has(value as CompletenessEvidenceKind);
}

export function parseEvidenceInventory(raw: unknown): EvidenceInventoryItem[] | null {
  if (!Array.isArray(raw)) return null;
  const items: EvidenceInventoryItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    const kindRaw =
      typeof record.evidence_kind === "string"
        ? record.evidence_kind
        : typeof record.evidenceKind === "string"
          ? record.evidenceKind
          : "";
    if (!isEvidenceKind(kindRaw)) continue;
    const statusRaw =
      typeof record.status === "string" ? record.status : "present";
    const status =
      statusRaw === "unverified" || statusRaw === "conflicting" || statusRaw === "present"
        ? statusRaw
        : null;
    if (!status) continue;
    const sourceRef =
      typeof record.source_ref === "string"
        ? record.source_ref
        : typeof record.sourceRef === "string"
          ? record.sourceRef
          : null;
    items.push({ evidenceKind: kindRaw, status, sourceRef });
  }
  return items;
}

export function listTradeCompletenessTemplates() {
  return getApprovedTradeCompletenessTemplates().map((t) => ({
    id: t.id,
    version: t.version,
    status: t.status,
    trade: t.trade,
    work_element_type: t.workElementType,
    source_document: t.sourceDocument,
    source_revision: t.sourceRevision,
    source_clause: t.sourceClause,
    effective_from: t.effectiveFrom,
    jurisdiction_note: t.jurisdictionNote,
    requirement_count: t.requirements.length,
  }));
}

export function runTradeCompletenessEvaluation(
  templateId: string,
  inventory: EvidenceInventoryItem[]
):
  | { ok: true; evaluation: TradeCompletenessEvaluation }
  | { ok: false; error: string; code: string } {
  const template = getTradeCompletenessTemplateById(templateId);
  if (!template) {
    return { ok: false, error: "Unknown or unapproved template", code: "TEMPLATE_NOT_FOUND" };
  }
  return { ok: true, evaluation: evaluateTradeCompleteness(template, inventory) };
}

export async function getLatestWaterproofingEvaluation(
  supabase: SupabaseClient,
  projectId: string,
  tenantId: string
): Promise<{ verdict: CompletenessVerdict; id: string } | null> {
  const { data, error } = await supabase
    .from("construction_completeness_evaluations")
    .select("id, verdict")
    .eq("tenant_id", tenantId)
    .eq("project_id", projectId)
    .eq("template_id", WATERPROOFING_TEMPLATE_ID)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  const verdict = data.verdict as CompletenessVerdict;
  if (!verdict || typeof data.id !== "string") return null;
  return { verdict, id: data.id };
}

/**
 * T06 gate: wet-area covering / close requires a latest waterproofing evaluation
 * at READY_FOR_HUMAN_REVIEW (missing/insufficient evidence blocks).
 */
export async function assertWaterproofingCoverAllowed(
  supabase: SupabaseClient,
  projectId: string,
  tenantId: string
): Promise<{ ok: true } | { ok: false; error: string; code: string }> {
  const latest = await getLatestWaterproofingEvaluation(supabase, projectId, tenantId);
  if (!latest) {
    return {
      ok: false,
      error:
        "Wet-area covering blocked: waterproofing completeness evaluation missing — run checklist before closing covering works",
      code: "WATERPROOFING_EVAL_MISSING",
    };
  }
  if (isWaterproofingCoverBlockedByVerdict(latest.verdict)) {
    return {
      ok: false,
      error: `Wet-area covering blocked: latest waterproofing verdict is ${latest.verdict} (required READY_FOR_HUMAN_REVIEW; never auto-PASS)`,
      code: "WATERPROOFING_COVER_BLOCKED",
    };
  }
  return { ok: true };
}

export async function persistTradeCompletenessEvaluation(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    projectId: string;
    actorUserId: string;
    evaluation: TradeCompletenessEvaluation;
    inventory: EvidenceInventoryItem[];
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string; code: string }> {
  const { data, error } = await supabase
    .from("construction_completeness_evaluations")
    .insert({
      tenant_id: input.tenantId,
      project_id: input.projectId,
      template_id: input.evaluation.templateId,
      template_version: input.evaluation.templateVersion,
      trade: input.evaluation.trade,
      verdict: input.evaluation.verdict,
      missing_required_count: input.evaluation.missingRequiredCount,
      missing_recommended_count: input.evaluation.missingRecommendedCount,
      result_json: {
        items: input.evaluation.items,
        questions: input.evaluation.questions,
        inventory: input.inventory,
      },
      created_by: input.actorUserId,
    })
    .select("id")
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.message, code: "PERSIST_FAILED" };
  }
  const id = typeof data?.id === "string" ? data.id : null;
  if (!id) {
    return { ok: false, error: "persist returned no id", code: "PERSIST_FAILED" };
  }
  return { ok: true, id };
}
