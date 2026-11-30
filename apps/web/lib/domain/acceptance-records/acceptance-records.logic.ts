/**
 * Pure validation / normalization for T05/T07/T08 acceptance records.
 * Unknown keys (including cost/price/blame fields) are dropped, never persisted.
 */

import {
  ACCEPTANCE_RECORD_KINDS,
  type AcceptanceRecordInput,
  type AcceptanceRecordKind,
  type CrewReturnConfirmationPayload,
  type FrontLossPayload,
  type PartialDeliveryPayload,
  type ZoneHandoverPayload,
} from "./acceptance-records.types";

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TEXT = 2000;
const MAX_SHORT = 200;
const MAX_LIST = 50;

export function isAcceptanceRecordKind(v: unknown): v is AcceptanceRecordKind {
  return typeof v === "string" && (ACCEPTANCE_RECORD_KINDS as readonly string[]).includes(v);
}

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function optStr(v: unknown, max: number): string | null {
  const s = str(v, max);
  return s.length > 0 ? s : null;
}

function isIsoDate(v: string): boolean {
  if (!DATE_RE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function qty(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 1000) / 1000;
}

function asObject(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function parseFrontLoss(raw: unknown): ParseResult<FrontLossPayload> {
  const o = asObject(raw);
  const front_label = str(o.front_label, MAX_SHORT);
  const reason = str(o.reason, MAX_TEXT);
  const redistribution_note = str(o.redistribution_note, MAX_TEXT);
  const effective_date = optStr(o.effective_date, 10);
  if (!front_label) return { ok: false, error: "front_label required" };
  if (!reason) return { ok: false, error: "reason required" };
  if (!redistribution_note) return { ok: false, error: "redistribution_note required" };
  if (effective_date && !isIsoDate(effective_date)) {
    return { ok: false, error: "effective_date must be YYYY-MM-DD" };
  }
  return {
    ok: true,
    value: {
      front_label,
      reason,
      customer_change_ref: optStr(o.customer_change_ref, MAX_SHORT),
      redistribution_note,
      effective_date,
    },
  };
}

export function parseCrewReturn(raw: unknown): ParseResult<CrewReturnConfirmationPayload> {
  const o = asObject(raw);
  const front_loss_id = str(o.front_loss_id, 64);
  const crew_label = str(o.crew_label, MAX_SHORT);
  const returned_on = str(o.returned_on, 10);
  if (!front_loss_id) return { ok: false, error: "front_loss_id required" };
  if (!crew_label) return { ok: false, error: "crew_label required" };
  if (!isIsoDate(returned_on)) return { ok: false, error: "returned_on must be YYYY-MM-DD" };
  return {
    ok: true,
    value: { front_loss_id, crew_label, returned_on, note: optStr(o.note, MAX_TEXT) },
  };
}

/**
 * T07: ordered = usable + missing + quarantine. Quarantine (damaged) stays out of
 * issuable stock; issuable quantity is always the usable quantity only.
 */
export function parsePartialDelivery(raw: unknown): ParseResult<PartialDeliveryPayload> {
  const o = asObject(raw);
  const material_label = str(o.material_label, MAX_SHORT);
  const unit = str(o.unit, 20);
  if (!material_label) return { ok: false, error: "material_label required" };
  if (!unit) return { ok: false, error: "unit required" };
  const ordered_qty = qty(o.ordered_qty);
  const usable_qty = qty(o.usable_qty);
  const missing_qty = qty(o.missing_qty);
  const quarantine_qty = qty(o.quarantine_qty);
  if (ordered_qty === null || usable_qty === null || missing_qty === null || quarantine_qty === null) {
    return { ok: false, error: "quantities must be non-negative numbers" };
  }
  const sum = Math.round((usable_qty + missing_qty + quarantine_qty) * 1000) / 1000;
  if (sum !== ordered_qty) {
    return { ok: false, error: "usable + missing + quarantine must equal ordered quantity" };
  }
  const damage_note = optStr(o.damage_note, MAX_TEXT);
  if (quarantine_qty > 0 && !damage_note) {
    return { ok: false, error: "damage_note required when quarantine quantity > 0" };
  }
  return {
    ok: true,
    value: {
      material_label,
      unit,
      ordered_qty,
      usable_qty,
      missing_qty,
      quarantine_qty,
      damage_note,
      issuable_qty: issuableQuantity({ usable_qty }),
    },
  };
}

/** Only usable stock may be issued to install; quarantine and missing never count. */
export function issuableQuantity(q: { usable_qty: number }): number {
  return q.usable_qty;
}

export function canIssueToInstall(
  q: { usable_qty: number; quarantine_qty?: number },
  requestedQty: number
): boolean {
  return requestedQty > 0 && requestedQty <= issuableQuantity(q);
}

function strList(v: unknown, max: number): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => str(x, max))
    .filter((x) => x.length > 0)
    .slice(0, MAX_LIST);
}

export function parseZoneHandover(raw: unknown): ParseResult<ZoneHandoverPayload> {
  const o = asObject(raw);
  const zone_label = str(o.zone_label, MAX_SHORT);
  const from_trade = str(o.from_trade, MAX_SHORT);
  const to_trade = str(o.to_trade, MAX_SHORT);
  const state_before = str(o.state_before, MAX_TEXT);
  const state_after = str(o.state_after, MAX_TEXT);
  if (!zone_label) return { ok: false, error: "zone_label required" };
  if (!from_trade || !to_trade) return { ok: false, error: "from_trade and to_trade required" };
  if (!state_before || !state_after) return { ok: false, error: "state_before and state_after required" };
  const participants = strList(o.participants, MAX_SHORT);
  if (participants.length < 2) return { ok: false, error: "at least 2 participants required" };
  const exceptionsRaw = Array.isArray(o.known_exceptions) ? o.known_exceptions : [];
  const known_exceptions = exceptionsRaw
    .map((e) => (typeof e === "string" ? e : asObject(e).description))
    .map((e) => str(e, MAX_TEXT))
    .filter((e) => e.length > 0)
    .slice(0, MAX_LIST)
    .map((description) => ({ description }));
  return {
    ok: true,
    value: { zone_label, from_trade, to_trade, state_before, state_after, known_exceptions, participants },
  };
}

export function parseAcceptanceRecordInput(body: unknown): ParseResult<AcceptanceRecordInput> {
  const o = asObject(body);
  if (!isAcceptanceRecordKind(o.kind)) return { ok: false, error: "Invalid kind" };
  const kind = o.kind;
  switch (kind) {
    case "front_loss": {
      const r = parseFrontLoss(o.payload);
      return r.ok ? { ok: true, value: { kind, payload: r.value } } : r;
    }
    case "crew_return_confirmation": {
      const r = parseCrewReturn(o.payload);
      return r.ok ? { ok: true, value: { kind, payload: r.value } } : r;
    }
    case "partial_delivery": {
      const r = parsePartialDelivery(o.payload);
      return r.ok ? { ok: true, value: { kind, payload: r.value } } : r;
    }
    case "zone_handover": {
      const r = parseZoneHandover(o.payload);
      return r.ok ? { ok: true, value: { kind, payload: r.value } } : r;
    }
    default: {
      const _exhaustive: never = kind;
      return { ok: false, error: `Invalid kind: ${String(_exhaustive)}` };
    }
  }
}

/** Open fronts = front_loss records without a crew-return confirmation. */
export function frontsAwaitingCrewReturn(
  records: Array<{ id: string; kind: AcceptanceRecordKind; payload: unknown }>
): string[] {
  const confirmed = new Set<string>();
  for (const r of records) {
    if (r.kind === "crew_return_confirmation") {
      const id = asObject(r.payload).front_loss_id;
      if (typeof id === "string") confirmed.add(id);
    }
  }
  return records.filter((r) => r.kind === "front_loss" && !confirmed.has(r.id)).map((r) => r.id);
}
