import type { ChangeImpactGraph, ImpactNode, KnownMeasure } from "./change-impact.types";

export const PARTITION_RELOCATION_FIXTURE_ID = "partition_relocation";

function known(value: number, unit: string, source: string): KnownMeasure {
  return { status: "known", value, unit, source };
}

function node(
  partial: Omit<ImpactNode, "source_revision" | "source_present" | "currency"> & {
    source_revision?: string;
    source_present?: boolean;
    currency?: string | null;
  }
): ImpactNode {
  return {
    source_revision: "fixture:partition_relocation:v1",
    source_present: true,
    currency: "RUB",
    ...partial,
  };
}

/** Bounded construction fixture: moving a partition affects sockets, finish, furniture, supply, crew return. */
export function buildPartitionRelocationFixture(currency = "RUB"): ChangeImpactGraph {
  const src = "fixture:partition_relocation";
  return {
    fixture_id: PARTITION_RELOCATION_FIXTURE_ID,
    truncated: false,
    nodes: [
      node({
        id: "partition_move",
        kind: "work",
        label_key: "changeImpactNodePartitionMove",
        relation: "direct",
        dependency: "known",
        depends_on: [],
        overlap_group: null,
        delay_days: known(4, "day", src),
        customer_price: known(40000, currency, src),
        internal_cost: known(28000, currency, src),
        currency,
      }),
      node({
        id: "demolition_waste",
        kind: "waste",
        label_key: "changeImpactNodeDemolitionWaste",
        relation: "downstream",
        dependency: "known",
        depends_on: ["partition_move"],
        overlap_group: null,
        delay_days: known(1, "day", src),
        customer_price: known(6000, currency, src),
        internal_cost: known(4500, currency, src),
        currency,
      }),
      node({
        id: "sockets",
        kind: "work",
        label_key: "changeImpactNodeSockets",
        relation: "downstream",
        dependency: "known",
        depends_on: ["partition_move"],
        overlap_group: "follow_on",
        delay_days: known(2, "day", src),
        customer_price: known(8000, currency, src),
        internal_cost: known(5500, currency, src),
        currency,
      }),
      node({
        id: "finish",
        kind: "work",
        label_key: "changeImpactNodeFinish",
        relation: "downstream",
        dependency: "known",
        depends_on: ["partition_move"],
        overlap_group: "follow_on",
        delay_days: known(3, "day", src),
        customer_price: known(12000, currency, src),
        internal_cost: known(8000, currency, src),
        currency,
      }),
      node({
        id: "furniture",
        kind: "work",
        label_key: "changeImpactNodeFurniture",
        relation: "downstream",
        dependency: "assumption",
        depends_on: ["finish"],
        overlap_group: null,
        delay_days: known(1, "day", src),
        customer_price: known(5000, currency, src),
        internal_cost: known(3000, currency, src),
        currency,
      }),
      node({
        id: "supply",
        kind: "materials",
        label_key: "changeImpactNodeSupply",
        relation: "downstream",
        dependency: "known",
        depends_on: ["partition_move"],
        overlap_group: null,
        delay_days: known(2, "day", src),
        customer_price: known(9000, currency, src),
        internal_cost: known(7000, currency, src),
        currency,
      }),
      node({
        id: "inspection",
        kind: "inspection",
        label_key: "changeImpactNodeInspection",
        relation: "downstream",
        dependency: "known",
        depends_on: ["finish"],
        overlap_group: null,
        delay_days: known(1, "day", src),
        customer_price: known(3000, currency, src),
        internal_cost: known(2000, currency, src),
        currency,
      }),
      node({
        id: "crew_return",
        kind: "remobilization",
        label_key: "changeImpactNodeCrewReturn",
        relation: "downstream",
        dependency: "known",
        depends_on: ["inspection"],
        overlap_group: null,
        delay_days: known(1, "day", src),
        customer_price: known(4000, currency, src),
        internal_cost: known(3500, currency, src),
        currency,
      }),
    ],
  };
}

export function matchesPartitionRelocationFixture(title: string, description: string | null): boolean {
  const text = `${title} ${description ?? ""}`.toLowerCase();
  return /перегород|partition|tabique|tramezz|divisoria|mampara/.test(text);
}
