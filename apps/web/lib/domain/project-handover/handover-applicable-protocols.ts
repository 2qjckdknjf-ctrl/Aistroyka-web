/**
 * Applicable handover protocol checklist (T10/T17).
 * Required protocols are detected even when no row was ever created.
 * Optional WIP drafts are out of scope for project-level blocking (see readiness).
 */
import type { ProjectDocumentType } from "@/lib/domain/documents/document.types";
import type { HandoverBlocker } from "./project-handover.types";

export type ApplicableHandoverProtocol = {
  id: string;
  documentType: ProjectDocumentType;
  acceptingStatuses: readonly string[];
  neverCreatedCode: string;
  notAcceptedCode: string;
  title: string;
  detailNeverCreated: string;
  detailNotAccepted: string;
};

/** Bounded first checklist — extend when more required protocols are approved. */
export const PROJECT_HANDOVER_APPLICABLE_PROTOCOLS: readonly ApplicableHandoverProtocol[] = [
  {
    id: "handover_completion_act",
    documentType: "act",
    acceptingStatuses: ["approved", "archived"],
    neverCreatedCode: "required_protocol_never_created",
    notAcceptedCode: "required_protocol_not_accepted",
    title: "Required completion act missing",
    detailNeverCreated:
      "No completion act exists yet; absence is detected from the applicable checklist, not from open-document counts.",
    detailNotAccepted:
      "A completion act exists but none is approved or archived; handover cannot proceed.",
  },
] as const;

export type ProtocolCountSnapshot = {
  /** Total rows of this document type (any status). null = query failed. */
  total: number | null;
  /** Rows in accepting statuses. null = query failed. */
  accepted: number | null;
};

/**
 * Pure T17 evaluation for one protocol.
 * T10 is handled separately by excluding optional drafts from open-document blockers.
 */
export function blockersForApplicableProtocol(
  protocol: ApplicableHandoverProtocol,
  counts: ProtocolCountSnapshot,
  href: string
): HandoverBlocker[] {
  if (counts.total === null || counts.accepted === null) {
    return [
      {
        code: `${protocol.neverCreatedCode}_unavailable`,
        severity: "blocking",
        title: "Required protocol status unavailable",
        detail: `Could not verify required protocol "${protocol.id}"; handover cannot proceed until the source is available.`,
        count: 0,
        href,
      },
    ];
  }

  if (counts.total === 0) {
    return [
      {
        code: protocol.neverCreatedCode,
        severity: "blocking",
        title: protocol.title,
        detail: protocol.detailNeverCreated,
        count: 0,
        href,
      },
    ];
  }

  if (counts.accepted === 0) {
    return [
      {
        code: protocol.notAcceptedCode,
        severity: "blocking",
        title: protocol.title,
        detail: protocol.detailNotAccepted,
        count: counts.total,
        href,
      },
    ];
  }

  return [];
}
