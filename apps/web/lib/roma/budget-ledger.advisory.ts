export const BUDGET_LEDGER_VERSION = "bl_v1";

export type BudgetDecision = "ALLOW" | "DENY" | "PENDING";

export type ReservationStatus = "reserved" | "settled" | "released" | "unknown";

export type BudgetReservation = {
  reservation_id: string;
  amount: number;
  status: ReservationStatus;
};

export type BudgetCharge = {
  charge_id: string;
  reservation_id: string;
  amount: number | null;
  sequence: number;
  verification: boolean;
};

export type BudgetLedger = {
  schema_version: string;
  ledger_id: string;
  currency: string;
  period: string;
  limit: number | null;
  snapshot_id: string;
  revoked: boolean;
  reservations: BudgetReservation[];
  charges: BudgetCharge[];
};

export type BudgetAdmission = {
  decision: BudgetDecision;
  paid_call: false;
  remaining: number | null;
  reserved: number;
  settled: number;
  pending_unknown: number;
  reasons: string[];
  advisory: true;
};

function cloneLedger(ledger: BudgetLedger): BudgetLedger {
  return {
    ...ledger,
    reservations: ledger.reservations.map((item) => ({ ...item })),
    charges: ledger.charges.map((item) => ({ ...item })),
  };
}

function sumReserved(ledger: BudgetLedger): number {
  return ledger.reservations
    .filter((item) => item.status === "reserved")
    .reduce((total, item) => total + item.amount, 0);
}

function sumSettled(ledger: BudgetLedger): number {
  return ledger.charges
    .filter((item) => typeof item.amount === "number")
    .reduce((total, item) => total + (item.amount ?? 0), 0);
}

function sumPendingUnknown(ledger: BudgetLedger): number {
  return ledger.reservations
    .filter((item) => item.status === "unknown")
    .reduce((total, item) => total + item.amount, 0);
}

export function remainingBudget(ledger: BudgetLedger): number | null {
  if (typeof ledger.limit !== "number" || !Number.isFinite(ledger.limit)) return null;
  return ledger.limit - sumReserved(ledger) - sumSettled(ledger) - sumPendingUnknown(ledger);
}

function admission(
  ledger: BudgetLedger,
  decision: BudgetDecision,
  reasons: string[]
): BudgetAdmission {
  return {
    decision,
    paid_call: false,
    remaining: remainingBudget(ledger),
    reserved: sumReserved(ledger),
    settled: sumSettled(ledger),
    pending_unknown: sumPendingUnknown(ledger),
    reasons,
    advisory: true,
  };
}

export function parseBudgetLedger(raw: unknown): { ledger: BudgetLedger } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "ledger must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== BUDGET_LEDGER_VERSION) return { error: "schema_version must be bl_v1" };
  for (const key of ["ledger_id", "currency", "period", "snapshot_id"] as const) {
    if (typeof obj[key] !== "string" || !String(obj[key]).trim()) return { error: `${key} required` };
  }
  if (obj.limit !== null && (typeof obj.limit !== "number" || !Number.isFinite(obj.limit))) {
    return { error: "limit invalid" };
  }
  if (typeof obj.revoked !== "boolean") return { error: "revoked required" };
  if (!Array.isArray(obj.reservations) || !Array.isArray(obj.charges)) {
    return { error: "reservations and charges required" };
  }
  return { ledger: obj as BudgetLedger };
}

export function evaluateBudgetSnapshot(
  ledger: BudgetLedger,
  expectedSnapshotId: string
): BudgetAdmission {
  if (ledger.schema_version !== BUDGET_LEDGER_VERSION) {
    return admission(ledger, "DENY", ["schema_version must be bl_v1"]);
  }
  if (ledger.revoked) return admission(ledger, "DENY", ["revoked budget denies new paid call"]);
  if (remainingBudget(ledger) === null) {
    return admission(ledger, "DENY", ["unknown budget denies new paid call"]);
  }
  if (!expectedSnapshotId || ledger.snapshot_id !== expectedSnapshotId) {
    return admission(ledger, "DENY", ["stale snapshot denies new paid call"]);
  }
  if ((remainingBudget(ledger) ?? 0) <= 0) {
    return admission(ledger, "DENY", ["exhausted budget denies new paid call"]);
  }
  return admission(ledger, "ALLOW", ["advisory budget snapshot accepted; no paid call"]);
}

export function reserveBudget(
  ledger: BudgetLedger,
  reservationId: string,
  amount: number,
  expectedSnapshotId: string
): { ledger: BudgetLedger; admission: BudgetAdmission } {
  if (reservationId.trim()) {
    const existing = ledger.reservations.find((item) => item.reservation_id === reservationId);
    if (existing) {
      return { ledger, admission: admission(ledger, "ALLOW", ["duplicate reservation does not reserve twice"]) };
    }
  }
  const snapshot = evaluateBudgetSnapshot(ledger, expectedSnapshotId);
  if (snapshot.decision !== "ALLOW") return { ledger, admission: snapshot };
  if (!reservationId.trim() || !(amount > 0)) {
    return { ledger, admission: admission(ledger, "DENY", ["reservation id and positive amount required"]) };
  }
  const remaining = remainingBudget(ledger) ?? 0;
  if (amount > remaining) {
    return { ledger, admission: admission(ledger, "DENY", ["concurrent reservation exceeds remaining budget"]) };
  }
  const next = cloneLedger(ledger);
  next.reservations.push({ reservation_id: reservationId, amount, status: "reserved" });
  return { ledger: next, admission: admission(next, "ALLOW", ["reservation recorded; no paid call"]) };
}

export function settleBudget(
  ledger: BudgetLedger,
  charge: BudgetCharge,
  expectedSnapshotId: string
): { ledger: BudgetLedger; admission: BudgetAdmission } {
  if (ledger.schema_version !== BUDGET_LEDGER_VERSION) {
    return { ledger, admission: admission(ledger, "DENY", ["schema_version must be bl_v1"]) };
  }
  if (ledger.snapshot_id !== expectedSnapshotId) {
    return { ledger, admission: admission(ledger, "DENY", ["stale snapshot denies new paid call"]) };
  }
  if (ledger.charges.some((item) => item.charge_id === charge.charge_id || item.sequence === charge.sequence)) {
    return { ledger, admission: admission(ledger, "ALLOW", ["repeated usage does not change totals"]) };
  }
  const reservation = ledger.reservations.find((item) => item.reservation_id === charge.reservation_id);
  if (!reservation) {
    return { ledger, admission: admission(ledger, "DENY", ["settlement requires an existing reservation"]) };
  }
  if (reservation.status !== "reserved") {
    return { ledger, admission: admission(ledger, "DENY", ["settlement requires an open reservation"]) };
  }
  if (charge.amount !== null && !(charge.amount >= 0)) {
    return { ledger, admission: admission(ledger, "DENY", ["settlement amount must be non-negative"]) };
  }
  const next = cloneLedger(ledger);
  const nextReservation = next.reservations.find((item) => item.reservation_id === charge.reservation_id);
  if (!nextReservation) {
    return { ledger, admission: admission(ledger, "DENY", ["settlement requires an existing reservation"]) };
  }
  next.charges.push({ ...charge });
  next.charges.sort((left, right) => left.sequence - right.sequence);
  if (charge.amount === null) {
    nextReservation.status = "unknown";
    return {
      ledger: next,
      admission: admission(next, "PENDING", ["unknown charge remains pending, never zero"]),
    };
  }
  nextReservation.status = "settled";
  return { ledger: next, admission: admission(next, "ALLOW", ["charge settled; no paid call"]) };
}

export function revokeBudget(ledger: BudgetLedger): BudgetLedger {
  const next = cloneLedger(ledger);
  next.revoked = true;
  return next;
}

export function skipVerificationAttempt(): BudgetAdmission {
  return {
    decision: "DENY",
    paid_call: false,
    remaining: null,
    reserved: 0,
    settled: 0,
    pending_unknown: 0,
    reasons: ["optimization cannot skip mandatory verification"],
    advisory: true,
  };
}
