/**
 * Dubai ACCEPTANCE UX (T05/T07/T08) — shared types.
 * Internal contractor workspace only. No cost/price fields by design.
 */

export const ACCEPTANCE_RECORD_KINDS = [
  "front_loss",
  "crew_return_confirmation",
  "partial_delivery",
  "zone_handover",
] as const;

export type AcceptanceRecordKind = (typeof ACCEPTANCE_RECORD_KINDS)[number];

/** T05: customer change removed a work front. */
export interface FrontLossPayload {
  front_label: string;
  reason: string;
  /** Optional reference to the customer change (free text / change order id). */
  customer_change_ref: string | null;
  redistribution_note: string;
  effective_date: string | null;
}

/** T05: crew return confirmed separately from front loss. */
export interface CrewReturnConfirmationPayload {
  front_loss_id: string;
  crew_label: string;
  returned_on: string;
  note: string | null;
}

/** T07: separate quantities. Quarantine is never issuable to install. */
export interface PartialDeliveryPayload {
  material_label: string;
  unit: string;
  ordered_qty: number;
  usable_qty: number;
  missing_qty: number;
  quarantine_qty: number;
  damage_note: string | null;
  /** Derived server-side: always equals usable_qty. */
  issuable_qty: number;
}

export interface ZoneHandoverException {
  description: string;
}

/** T08: neutral handover record. No fault/blame fields exist by design. */
export interface ZoneHandoverPayload {
  zone_label: string;
  from_trade: string;
  to_trade: string;
  state_before: string;
  state_after: string;
  known_exceptions: ZoneHandoverException[];
  participants: string[];
}

export type AcceptancePayloadByKind = {
  front_loss: FrontLossPayload;
  crew_return_confirmation: CrewReturnConfirmationPayload;
  partial_delivery: PartialDeliveryPayload;
  zone_handover: ZoneHandoverPayload;
};

export interface AcceptanceRecord<K extends AcceptanceRecordKind = AcceptanceRecordKind> {
  id: string;
  tenant_id: string;
  project_id: string;
  kind: K;
  payload: AcceptancePayloadByKind[K];
  created_by: string | null;
  created_at: string;
}

export type AcceptanceRecordInput = {
  [K in AcceptanceRecordKind]: { kind: K; payload: AcceptancePayloadByKind[K] };
}[AcceptanceRecordKind];
