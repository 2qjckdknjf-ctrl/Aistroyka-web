import { describe, expect, it } from "vitest";
import {
  evaluateBudgetSnapshot,
  remainingBudget,
  reserveBudget,
  revokeBudget,
  settleBudget,
  skipVerificationAttempt,
  type BudgetLedger,
} from "./budget-ledger.advisory";

const SNAPSHOT = "snap-budget-r1";

function emptyLedger(overrides: Partial<BudgetLedger> = {}): BudgetLedger {
  return {
    schema_version: "bl_v1",
    ledger_id: "LEDGER-BUDGET-001",
    currency: "EUR",
    period: "2026-12",
    limit: 10,
    snapshot_id: SNAPSHOT,
    revoked: false,
    reservations: [],
    charges: [],
    ...overrides,
  };
}

describe("GROW-BUDGET-001 advisory ledger", () => {
  it("reserves then settles without authorizing a paid call", () => {
    const reserved = reserveBudget(emptyLedger(), "res-1", 4, SNAPSHOT);
    expect(reserved.admission.decision).toBe("ALLOW");
    expect(reserved.admission.paid_call).toBe(false);
    expect(remainingBudget(reserved.ledger)).toBe(6);
    const settled = settleBudget(
      reserved.ledger,
      {
        charge_id: "chg-1",
        reservation_id: "res-1",
        amount: 3,
        sequence: 1,
        verification: false,
      },
      SNAPSHOT
    );
    expect(settled.admission.settled).toBe(3);
    expect(settled.admission.reserved).toBe(0);
    expect(remainingBudget(settled.ledger)).toBe(7);
    expect(settled.admission.paid_call).toBe(false);
  });

  it("blocks a new paid call when the budget is exhausted or unknown", () => {
    expect(evaluateBudgetSnapshot(emptyLedger({ limit: 0 }), SNAPSHOT).decision).toBe("DENY");
    expect(evaluateBudgetSnapshot(emptyLedger({ limit: null }), SNAPSHOT).reasons).toContain(
      "unknown budget denies new paid call"
    );
  });

  it("keeps an unknown charge pending and never treats it as zero", () => {
    const reserved = reserveBudget(emptyLedger(), "res-unknown", 5, SNAPSHOT);
    const settled = settleBudget(
      reserved.ledger,
      {
        charge_id: "chg-unknown",
        reservation_id: "res-unknown",
        amount: null,
        sequence: 1,
        verification: true,
      },
      SNAPSHOT
    );
    expect(settled.admission.decision).toBe("PENDING");
    expect(settled.admission.pending_unknown).toBe(5);
    expect(settled.admission.settled).toBe(0);
    expect(remainingBudget(settled.ledger)).toBe(5);
    expect(evaluateBudgetSnapshot(settled.ledger, SNAPSHOT).decision).toBe("DENY");
    expect(reserveBudget(settled.ledger, "res-2", 1, SNAPSHOT).admission.decision).toBe("DENY");
    expect(reserveBudget(settled.ledger, "res-2", 1, SNAPSHOT).admission.reasons).toContain(
      "unknown charge remains pending and blocks a new paid call"
    );
  });

  it("does not change totals for repeated or out-of-order duplicate usage", () => {
    const reserved = reserveBudget(emptyLedger(), "res-1", 4, SNAPSHOT);
    const first = settleBudget(
      reserved.ledger,
      {
        charge_id: "chg-1",
        reservation_id: "res-1",
        amount: 4,
        sequence: 2,
        verification: false,
      },
      SNAPSHOT
    );
    const repeated = settleBudget(
      first.ledger,
      {
        charge_id: "chg-1",
        reservation_id: "res-1",
        amount: 4,
        sequence: 2,
        verification: false,
      },
      SNAPSHOT
    );
    expect(repeated.admission.settled).toBe(4);
    expect(repeated.ledger.charges).toHaveLength(1);

    const secondReserve = reserveBudget(emptyLedger(), "res-a", 3, SNAPSHOT);
    const later = settleBudget(
      secondReserve.ledger,
      {
        charge_id: "chg-later",
        reservation_id: "res-a",
        amount: 2,
        sequence: 2,
        verification: false,
      },
      SNAPSHOT
    );
    const earlierReservation = reserveBudget(later.ledger, "res-b", 3, SNAPSHOT);
    const earlier = settleBudget(
      earlierReservation.ledger,
      {
        charge_id: "chg-earlier",
        reservation_id: "res-b",
        amount: 1,
        sequence: 1,
        verification: true,
      },
      SNAPSHOT
    );
    expect(earlier.ledger.charges.map((item) => item.sequence)).toEqual([1, 2]);
    expect(earlier.admission.settled).toBe(3);
  });

  it("denies a stale snapshot and a concurrent reservation that exceeds remaining budget", () => {
    expect(evaluateBudgetSnapshot(emptyLedger(), "snap-old").decision).toBe("DENY");
    const first = reserveBudget(emptyLedger(), "res-a", 7, SNAPSHOT);
    const second = reserveBudget(first.ledger, "res-b", 4, SNAPSHOT);
    expect(second.admission.decision).toBe("DENY");
    expect(second.admission.reasons).toContain("concurrent reservation exceeds remaining budget");
    expect(remainingBudget(second.ledger)).toBe(3);
  });

  it("denies a new reservation after revoke and refuses skipped verification", () => {
    const revoked = revokeBudget(emptyLedger());
    expect(reserveBudget(revoked, "res-1", 1, SNAPSHOT).admission.decision).toBe("DENY");
    const reserved = reserveBudget(emptyLedger(), "res-1", 2, SNAPSHOT);
    expect(
      settleBudget(
        revokeBudget(reserved.ledger),
        {
          charge_id: "chg-revoked",
          reservation_id: "res-1",
          amount: 2,
          sequence: 1,
          verification: false,
        },
        SNAPSHOT
      ).admission.decision
    ).toBe("DENY");
    expect(skipVerificationAttempt().decision).toBe("DENY");
    expect(skipVerificationAttempt().reasons).toContain(
      "optimization cannot skip mandatory verification"
    );
  });
});
