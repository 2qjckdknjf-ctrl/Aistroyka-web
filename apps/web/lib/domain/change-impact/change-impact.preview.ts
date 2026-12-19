import { createHash } from "node:crypto";
import {
  buildPartitionRelocationFixture,
  matchesPartitionRelocationFixture,
  PARTITION_RELOCATION_FIXTURE_ID,
} from "./change-impact.fixture";
import type {
  ChangeImpactGraph,
  ChangeImpactPreviewManager,
  ChangeImpactPreviewPublic,
  ChangeOrderImpactSource,
  ImpactNode,
  Measure,
} from "./change-impact.types";

function unknown(reason: string): Measure {
  return { status: "unknown", reason };
}

function known(value: number, unit: string, source: string): Measure {
  return { status: "known", value, unit, source };
}

function recordedMeasure(
  value: number | null,
  unit: string,
  source: string,
  missingReason: string
): Measure {
  if (value == null || !Number.isFinite(value)) return unknown(missingReason);
  return known(value, unit, source);
}

function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`)
    .join(",")}}`;
}

export function digestChangeImpactInputs(input: {
  source: ChangeOrderImpactSource;
  graph: ChangeImpactGraph;
  linkedDocumentPresent: boolean | null;
  linkedMilestonePresent: boolean | null;
}): string {
  return createHash("sha256")
    .update(
      canonicalize({
        change_order_id: input.source.id,
        updated_at: input.source.updated_at,
        title: input.source.title,
        description: input.source.description,
        currency: input.source.currency,
        schedule_delta_days: input.source.schedule_delta_days,
        budget_delta_amount: input.source.budget_delta_amount,
        customer_amount_delta: input.source.customer_amount_delta,
        linked_document_id: input.source.linked_document_id,
        linked_document_present: input.linkedDocumentPresent,
        linked_milestone_id: input.source.linked_milestone_id,
        linked_milestone_present: input.linkedMilestonePresent,
        fixture_id: input.graph.fixture_id,
        truncated: input.graph.truncated,
        nodes: input.graph.nodes.map((n) => ({
          id: n.id,
          depends_on: n.depends_on,
          overlap_group: n.overlap_group,
          delay_days: n.delay_days,
          customer_price: n.customer_price,
          internal_cost: n.internal_cost,
          currency: n.currency,
          source_revision: n.source_revision,
          source_present: n.source_present,
        })),
      }),
      "utf8"
    )
    .digest("hex");
}

function hasCycle(nodes: ImpactNode[]): boolean {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const walk = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    const node = byId.get(id);
    if (node) {
      for (const dep of node.depends_on) {
        if (walk(dep)) return true;
      }
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };
  return nodes.some((n) => walk(n.id));
}

function collectNotes(graph: ChangeImpactGraph, sourceRevoked: boolean, currency: string): string[] {
  const notes: string[] = [];
  if (sourceRevoked) notes.push("source_revoked");
  if (graph.truncated) notes.push("graph_truncated");
  if (hasCycle(graph.nodes)) notes.push("dependency_cycle");
  if (graph.nodes.some((n) => !n.source_present)) notes.push("missing_source");
  const currencies = new Set(
    graph.nodes.map((n) => n.currency).filter((c): c is string => typeof c === "string" && c.length > 0)
  );
  if (currencies.size > 1 || (currencies.size === 1 && !currencies.has(currency))) notes.push("mixed_currency");
  if (graph.nodes.some((n) => n.delay_days.status === "known" && n.delay_days.unit !== "day")) {
    notes.push("invalid_unit");
  }
  return notes;
}

function aggregateDelay(graph: ChangeImpactGraph, notes: string[]): Measure {
  if (notes.includes("graph_truncated")) return unknown("graph_truncated");
  if (notes.includes("dependency_cycle")) return unknown("dependency_cycle");
  if (notes.includes("missing_source")) return unknown("missing_source");
  if (notes.includes("invalid_unit")) return unknown("invalid_unit");
  if (graph.nodes.length === 0) return unknown("no_dependency_graph");
  if (graph.nodes.some((n) => n.delay_days.status !== "known")) return unknown("incomplete_delay");

  const groups = new Map<string, number>();
  for (const node of graph.nodes) {
    const delay = node.delay_days.status === "known" ? node.delay_days.value : 0;
    const key = node.overlap_group ?? `node:${node.id}`;
    groups.set(key, Math.max(groups.get(key) ?? 0, delay));
  }
  const total = [...groups.values()].reduce((sum, n) => sum + n, 0);
  return known(total, "day", graph.fixture_id ? `fixture:${graph.fixture_id}` : "impact_graph");
}

function aggregateMoney(
  graph: ChangeImpactGraph,
  notes: string[],
  pick: (node: ImpactNode) => Measure,
  currency: string
): Measure {
  if (notes.includes("graph_truncated")) return unknown("graph_truncated");
  if (notes.includes("dependency_cycle")) return unknown("dependency_cycle");
  if (notes.includes("missing_source")) return unknown("missing_source");
  if (notes.includes("mixed_currency")) return unknown("mixed_currency");
  if (graph.nodes.length === 0) return unknown("no_dependency_graph");
  const measures = graph.nodes.map(pick);
  if (measures.some((m) => m.status !== "known")) return unknown("incomplete_cost");
  const total = measures.reduce((sum, m) => sum + (m.status === "known" ? m.value : 0), 0);
  return known(total, currency, graph.fixture_id ? `fixture:${graph.fixture_id}` : "impact_graph");
}

export function resolveImpactGraph(
  source: ChangeOrderImpactSource,
  opts?: { fixtureId?: string | null; graph?: ChangeImpactGraph }
): ChangeImpactGraph {
  if (opts?.graph) return opts.graph;
  const requested = opts?.fixtureId?.trim() || null;
  if (
    requested === PARTITION_RELOCATION_FIXTURE_ID ||
    matchesPartitionRelocationFixture(source.title, source.description)
  ) {
    return buildPartitionRelocationFixture(source.currency || "RUB");
  }
  return { fixture_id: null, truncated: false, nodes: [] };
}

export function buildChangeImpactPreview(input: {
  source: ChangeOrderImpactSource;
  graph: ChangeImpactGraph;
  linkedDocumentPresent: boolean | null;
  linkedMilestonePresent: boolean | null;
}): ChangeImpactPreviewManager {
  const sourceRevoked =
    (input.source.linked_document_id != null && input.linkedDocumentPresent === false) ||
    (input.source.linked_milestone_id != null && input.linkedMilestonePresent === false);
  const notes = collectNotes(input.graph, sourceRevoked, input.source.currency);
  if (sourceRevoked) {
    notes.push("preview_invalidated");
  }

  const blocked = sourceRevoked;
  const calculatedDelay = blocked ? unknown("source_revoked") : aggregateDelay(input.graph, notes);
  const calculatedCustomer = blocked
    ? unknown("source_revoked")
    : aggregateMoney(input.graph, notes, (n) => n.customer_price, input.source.currency);
  const calculatedInternal = blocked
    ? unknown("source_revoked")
    : aggregateMoney(input.graph, notes, (n) => n.internal_cost, input.source.currency);

  return {
    change_order_id: input.source.id,
    revision: input.source.updated_at,
    digest: digestChangeImpactInputs(input),
    fixture_id: input.graph.fixture_id,
    advisory: true,
    source_revoked: sourceRevoked,
    recorded_schedule_delta_days: recordedMeasure(
      input.source.schedule_delta_days,
      "day",
      "change_order.schedule_delta_days",
      "schedule_delta_unspecified"
    ),
    recorded_customer_amount: recordedMeasure(
      input.source.customer_amount_delta,
      input.source.currency,
      "change_order.customer_amount_delta",
      "customer_amount_unspecified"
    ),
    recorded_internal_cost: recordedMeasure(
      input.source.budget_delta_amount,
      input.source.currency,
      "change_order.budget_delta_amount",
      "internal_cost_unspecified"
    ),
    calculated_delay_days: calculatedDelay,
    calculated_customer_price: calculatedCustomer,
    calculated_internal_cost: calculatedInternal,
    currency: input.source.currency,
    calendar: "project_day",
    consequences: input.graph.nodes,
    notes,
  };
}

export function toPublicChangeImpactPreview(preview: ChangeImpactPreviewManager): ChangeImpactPreviewPublic {
  return {
    change_order_id: preview.change_order_id,
    revision: preview.revision,
    digest: preview.digest,
    fixture_id: preview.fixture_id,
    advisory: true,
    source_revoked: preview.source_revoked,
    recorded_schedule_delta_days: preview.recorded_schedule_delta_days,
    recorded_customer_amount: preview.recorded_customer_amount,
    calculated_delay_days: preview.calculated_delay_days,
    calculated_customer_price: preview.calculated_customer_price,
    currency: preview.currency,
    calendar: preview.calendar,
    consequences: preview.consequences.map(({ internal_cost: _internal, ...rest }) => rest),
    notes: preview.notes,
  };
}
