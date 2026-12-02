import { describe, expect, it } from "vitest";
import {
  canIssueToInstall,
  frontsAwaitingCrewReturn,
  parseAcceptanceRecordInput,
  parseCrewReturn,
  parseFrontLoss,
  parsePartialDelivery,
  parseZoneHandover,
} from "./acceptance-records.logic";
import { deliveryQuantitiesBalance, splitLines } from "./acceptance-records.form";

describe("T05 front loss / crew return", () => {
  const base = { front_label: "Level 3 MEP", reason: "Customer removed scope", redistribution_note: "Crew to L5" };

  it("requires reason and redistribution note", () => {
    expect(parseFrontLoss({ ...base, reason: " " }).ok).toBe(false);
    expect(parseFrontLoss({ ...base, redistribution_note: "" }).ok).toBe(false);
    expect(parseFrontLoss({ ...base, front_label: "" }).ok).toBe(false);
  });

  it("persists reason + redistribution and validates optional date", () => {
    const r = parseFrontLoss({ ...base, effective_date: "2026-12-01", customer_change_ref: "CO-7" });
    expect(r).toMatchObject({ ok: true, value: { reason: "Customer removed scope", effective_date: "2026-12-01" } });
    expect(parseFrontLoss({ ...base, effective_date: "01/12/2026" }).ok).toBe(false);
    expect(parseFrontLoss({ ...base, effective_date: "2026-02-31" }).ok).toBe(false);
  });

  it("drops unknown/cost fields", () => {
    const r = parseFrontLoss({ ...base, cost: 1000, internal_margin: 5 });
    expect(r.ok && Object.keys(r.value)).not.toContain("cost");
    expect(r.ok && Object.keys(r.value)).not.toContain("internal_margin");
  });

  it("crew return is its own record referencing the front loss", () => {
    expect(parseCrewReturn({ crew_label: "A", returned_on: "2026-12-02" }).ok).toBe(false);
    expect(parseCrewReturn({ front_loss_id: "f1", crew_label: "A", returned_on: "bad" }).ok).toBe(false);
    expect(parseCrewReturn({ front_loss_id: "f1", crew_label: "A", returned_on: "2026-12-02" }).ok).toBe(true);
  });

  it("front loss stays open until crew return is confirmed", () => {
    const records = [
      { id: "f1", kind: "front_loss" as const, payload: {} },
      { id: "f2", kind: "front_loss" as const, payload: {} },
      { id: "c1", kind: "crew_return_confirmation" as const, payload: { front_loss_id: "f1" } },
    ];
    expect(frontsAwaitingCrewReturn(records)).toEqual(["f2"]);
    expect(frontsAwaitingCrewReturn(records.slice(0, 2))).toEqual(["f1", "f2"]);
  });
});

describe("T07 partial delivery", () => {
  const ok = {
    material_label: "Tiles 60x60",
    unit: "m2",
    ordered_qty: 100,
    usable_qty: 70,
    missing_qty: 20,
    quarantine_qty: 10,
    damage_note: "Cracked in transit",
  };

  it("keeps usable/missing/quarantine separate and issuable == usable", () => {
    const r = parsePartialDelivery(ok);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.issuable_qty).toBe(70);
      expect(r.value.quarantine_qty).toBe(10);
      expect(r.value.missing_qty).toBe(20);
    }
  });

  it("rejects quantities that do not sum to ordered", () => {
    expect(parsePartialDelivery({ ...ok, usable_qty: 80 }).ok).toBe(false);
  });

  it("handles decimal sums", () => {
    expect(parsePartialDelivery({ ...ok, ordered_qty: 0.3, usable_qty: 0.1, missing_qty: 0.1, quarantine_qty: 0.1 }).ok).toBe(true);
  });

  it("requires damage note when quarantine > 0, rejects negatives", () => {
    expect(parsePartialDelivery({ ...ok, damage_note: "" }).ok).toBe(false);
    expect(parsePartialDelivery({ ...ok, usable_qty: -5, missing_qty: 95 }).ok).toBe(false);
    expect(parsePartialDelivery({ ...ok, quarantine_qty: 0, usable_qty: 80, damage_note: "" }).ok).toBe(true);
  });

  it("quarantine is never issuable to install", () => {
    const q = { usable_qty: 70, quarantine_qty: 10 };
    expect(canIssueToInstall(q, 70)).toBe(true);
    expect(canIssueToInstall(q, 71)).toBe(false);
    expect(canIssueToInstall(q, 80)).toBe(false);
    expect(canIssueToInstall(q, 0)).toBe(false);
  });

  it("form helper mirrors balance check", () => {
    expect(deliveryQuantitiesBalance({ ordered: "100", usable: "70", missing: "20", quarantine: "10" })).toBe(true);
    expect(deliveryQuantitiesBalance({ ordered: "100", usable: "", missing: "0", quarantine: "0" })).toBe(false);
  });
});

describe("T08 zone handover", () => {
  const ok = {
    zone_label: "Apt 12",
    from_trade: "Painting",
    to_trade: "Furniture",
    state_before: "Walls primed",
    state_after: "Walls painted, floor protected",
    known_exceptions: ["Scratch near window", { description: "Socket cover missing" }],
    participants: ["A. Foreman", "B. Furniture lead"],
  };

  it("records before/after, exceptions, participants", () => {
    const r = parseZoneHandover(ok);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.known_exceptions).toEqual([
        { description: "Scratch near window" },
        { description: "Socket cover missing" },
      ]);
      expect(r.value.participants).toHaveLength(2);
    }
  });

  it("requires both states and at least 2 participants", () => {
    expect(parseZoneHandover({ ...ok, state_before: "" }).ok).toBe(false);
    expect(parseZoneHandover({ ...ok, state_after: "" }).ok).toBe(false);
    expect(parseZoneHandover({ ...ok, participants: ["Only one"] }).ok).toBe(false);
  });

  it("never persists blame/fault fields", () => {
    const r = parseZoneHandover({ ...ok, blamed_party: "Painting", fault: true, responsible: "X" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      const keys = Object.keys(r.value);
      expect(keys).not.toContain("blamed_party");
      expect(keys).not.toContain("fault");
      expect(keys).not.toContain("responsible");
    }
  });

  it("splitLines trims and drops blanks", () => {
    expect(splitLines(" a \n\n b\r\n")).toEqual(["a", "b"]);
  });
});

describe("parseAcceptanceRecordInput", () => {
  it("rejects unknown kind and non-objects", () => {
    expect(parseAcceptanceRecordInput({ kind: "nope", payload: {} }).ok).toBe(false);
    expect(parseAcceptanceRecordInput(null).ok).toBe(false);
  });

  it("dispatches by kind", () => {
    const r = parseAcceptanceRecordInput({
      kind: "front_loss",
      payload: { front_label: "F", reason: "R", redistribution_note: "N" },
    });
    expect(r).toMatchObject({ ok: true, value: { kind: "front_loss" } });
  });
});
