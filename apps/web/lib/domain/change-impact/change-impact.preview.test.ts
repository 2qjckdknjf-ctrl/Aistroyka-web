import { describe, expect, it } from "vitest";
import { buildPartitionRelocationFixture } from "./change-impact.fixture";
import {
  buildChangeImpactPreview,
  resolveImpactGraph,
  toPublicChangeImpactPreview,
} from "./change-impact.preview";
import type { ChangeOrderImpactSource } from "./change-impact.types";

const source = (over: Partial<ChangeOrderImpactSource> = {}): ChangeOrderImpactSource => ({
  id: "co1",
  title: "Перенос перегородки",
  description: "Сдвиг на 40 см",
  updated_at: "2026-12-19T00:00:00.000Z",
  currency: "RUB",
  schedule_delta_days: 5,
  budget_delta_amount: 90000,
  customer_amount_delta: 120000,
  linked_document_id: null,
  linked_milestone_id: null,
  ...over,
});

describe("change impact preview", () => {
  it("explains partition relocation consequences including sockets, finish, furniture, supply, crew return", () => {
    const graph = resolveImpactGraph(source());
    expect(graph.fixture_id).toBe("partition_relocation");
    const preview = buildChangeImpactPreview({
      source: source(),
      graph,
      linkedDocumentPresent: null,
      linkedMilestonePresent: null,
    });
    const ids = preview.consequences.map((c) => c.id);
    expect(ids).toEqual(
      expect.arrayContaining(["partition_move", "sockets", "finish", "furniture", "supply", "crew_return"])
    );
    expect(preview.calculated_delay_days).toMatchObject({ status: "known", value: 13, unit: "day" });
    expect(preview.recorded_customer_amount).toMatchObject({ status: "known", value: 120000 });
    expect(preview.recorded_internal_cost).toMatchObject({ status: "known", value: 90000 });
  });

  it("counts overlapping follow-on delays once", () => {
    const graph = buildPartitionRelocationFixture("RUB");
    const withoutOverlap = graph.nodes.reduce(
      (sum, n) => sum + (n.delay_days.status === "known" ? n.delay_days.value : 0),
      0
    );
    const preview = buildChangeImpactPreview({
      source: source(),
      graph,
      linkedDocumentPresent: null,
      linkedMilestonePresent: null,
    });
    expect(withoutOverlap).toBe(15);
    expect(preview.calculated_delay_days).toMatchObject({ status: "known", value: 13 });
  });

  it("returns UNKNOWN for a dependency cycle instead of a date", () => {
    const graph = buildPartitionRelocationFixture("RUB");
    graph.nodes = graph.nodes.map((n) =>
      n.id === "finish" ? { ...n, depends_on: ["furniture"] } : n.id === "furniture" ? { ...n, depends_on: ["finish"] } : n
    );
    const preview = buildChangeImpactPreview({
      source: source(),
      graph,
      linkedDocumentPresent: null,
      linkedMilestonePresent: null,
    });
    expect(preview.notes).toContain("dependency_cycle");
    expect(preview.calculated_delay_days).toEqual({ status: "unknown", reason: "dependency_cycle" });
    expect(preview.calculated_customer_price.status).toBe("unknown");
  });

  it("does not treat missing source or mixed currency as zero", () => {
    const missing = buildPartitionRelocationFixture("RUB");
    missing.nodes[0] = { ...missing.nodes[0], source_present: false };
    const missingPreview = buildChangeImpactPreview({
      source: source(),
      graph: missing,
      linkedDocumentPresent: null,
      linkedMilestonePresent: null,
    });
    expect(missingPreview.calculated_delay_days.status).toBe("unknown");
    expect(missingPreview.calculated_customer_price.status).toBe("unknown");

    const mixed = buildPartitionRelocationFixture("RUB");
    mixed.nodes[1] = { ...mixed.nodes[1], currency: "USD" };
    const mixedPreview = buildChangeImpactPreview({
      source: source(),
      graph: mixed,
      linkedDocumentPresent: null,
      linkedMilestonePresent: null,
    });
    expect(mixedPreview.calculated_customer_price).toEqual({ status: "unknown", reason: "mixed_currency" });
  });

  it("invalidates the preview when a linked source is revoked and changes digest", () => {
    const graph = resolveImpactGraph(source({ linked_document_id: "doc1" }));
    const live = buildChangeImpactPreview({
      source: source({ linked_document_id: "doc1" }),
      graph,
      linkedDocumentPresent: true,
      linkedMilestonePresent: null,
    });
    const revoked = buildChangeImpactPreview({
      source: source({ linked_document_id: "doc1" }),
      graph,
      linkedDocumentPresent: false,
      linkedMilestonePresent: null,
    });
    expect(revoked.source_revoked).toBe(true);
    expect(revoked.calculated_delay_days).toEqual({ status: "unknown", reason: "source_revoked" });
    expect(revoked.digest).not.toBe(live.digest);
  });

  it("customer projection omits internal cost fields and unspecified amounts stay UNKNOWN", () => {
    const preview = buildChangeImpactPreview({
      source: source({ customer_amount_delta: null, budget_delta_amount: null, schedule_delta_days: null }),
      graph: resolveImpactGraph(source()),
      linkedDocumentPresent: null,
      linkedMilestonePresent: null,
    });
    expect(preview.recorded_customer_amount).toEqual({
      status: "unknown",
      reason: "customer_amount_unspecified",
    });
    expect(preview.recorded_internal_cost.status).toBe("unknown");
    const pub = toPublicChangeImpactPreview(preview);
    const json = JSON.stringify(pub);
    expect(json).not.toContain("internal_cost");
    expect(json).not.toContain("recorded_internal_cost");
    expect(json).not.toContain("budget_delta");
    expect(json).not.toContain("90000");
  });
});
