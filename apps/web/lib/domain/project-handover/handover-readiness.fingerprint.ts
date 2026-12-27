import type { HandoverBlocker, HandoverReadinessOutcome } from "./project-handover.types";

/**
 * Stable T11 snapshot of readiness content.
 * `checkedAt` is regenerated on every compute and cannot bind a client decision.
 */
export function handoverReadinessFingerprint(input: {
  outcome: HandoverReadinessOutcome;
  physicalReady: boolean;
  blockers: Array<Pick<HandoverBlocker, "code" | "severity" | "count">>;
}): string {
  const parts = [...input.blockers]
    .map((b) => `${b.code}:${b.severity}:${b.count}`)
    .sort();
  return `${input.outcome}|p${input.physicalReady ? 1 : 0}|${parts.join(",")}`;
}
