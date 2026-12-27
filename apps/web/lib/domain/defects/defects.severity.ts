import type { DefectSeverity } from "./defects.types";

export const DEFECT_SEVERITIES: readonly DefectSeverity[] = ["low", "medium", "high", "critical"];

/** Parse optional punch-list severity. Empty/null clears; unknown values fail closed. */
export function parseDefectSeverity(
  value: unknown
): { ok: true; severity: DefectSeverity | null } | { ok: false } {
  if (value === undefined || value === null || value === "") {
    return { ok: true, severity: null };
  }
  if (typeof value === "string" && (DEFECT_SEVERITIES as readonly string[]).includes(value)) {
    return { ok: true, severity: value as DefectSeverity };
  }
  return { ok: false };
}
