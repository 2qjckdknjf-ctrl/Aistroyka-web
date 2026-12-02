import type { DefectClosureBasis, DefectStatus } from "./defects.types";

/** Status graph without special early-close / reopen rules. */
export const DEFECT_STATUS_TRANSITIONS: Record<DefectStatus, DefectStatus[]> = {
  open: ["in_progress", "closed"],
  in_progress: ["ready_for_verification", "open", "closed"],
  ready_for_verification: ["resolved", "in_progress"],
  resolved: ["closed"],
  closed: ["open"],
};

export const EARLY_CLOSE_BASES: readonly DefectClosureBasis[] = [
  "cancelled",
  "duplicate",
  "permitted_deviation",
] as const;

export function isEarlyCloseBasis(basis: DefectClosureBasis | null | undefined): boolean {
  return basis != null && (EARLY_CLOSE_BASES as readonly string[]).includes(basis);
}

export function formatClosureResolutionNote(basis: DefectClosureBasis, reason: string): string {
  return `[${basis}] ${reason.trim()}`;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isDefectId(value: string): boolean {
  return UUID_RE.test(value.trim());
}

/** T03: encode primary blocker id into the closure resolution note. */
export function formatDuplicateClosureNote(primaryDefectId: string, reason: string): string {
  return `[duplicate:${primaryDefectId.trim()}] ${reason.trim()}`;
}

/** T16: encode prior closed/verified defect id on a recurrence open event. */
export function formatRecurrenceOpenNote(priorDefectId: string, detail?: string | null): string {
  const base = `[recurrence:${priorDefectId.trim()}]`;
  const d = detail?.trim() ?? "";
  return d.length > 0 ? `${base} ${d}` : base;
}

/**
 * Validate a status change. Early close and reopen require an explicit basis / note
 * (enforced by the service); this helper only answers graph + basis pairing.
 */
export function defectTransitionAllowed(
  from: DefectStatus,
  to: DefectStatus,
  closureBasis?: DefectClosureBasis | null
): { ok: true } | { ok: false; error: string } {
  const allowed = DEFECT_STATUS_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    return { ok: false, error: "Transition not allowed" };
  }

  if (to === "closed" && (from === "open" || from === "in_progress")) {
    if (!isEarlyCloseBasis(closureBasis ?? null)) {
      return {
        ok: false,
        error:
          "Early close requires closure_basis cancelled, duplicate, or permitted_deviation (use resolved→closed for verified_fix)",
      };
    }
    return { ok: true };
  }

  if (to === "closed" && from === "resolved") {
    if (closureBasis != null && closureBasis !== "verified_fix") {
      return { ok: false, error: "resolved→closed only accepts closure_basis verified_fix" };
    }
    return { ok: true };
  }

  if (from === "closed" && to === "open") {
    return { ok: true };
  }

  return { ok: true };
}
