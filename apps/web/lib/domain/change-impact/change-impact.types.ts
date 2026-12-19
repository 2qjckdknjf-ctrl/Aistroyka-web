export type ImpactKind =
  | "work"
  | "demolition"
  | "waste"
  | "materials"
  | "inspection"
  | "remobilization";

export type ImpactRelation = "direct" | "downstream";
export type ImpactDependency = "known" | "assumption";

export type KnownMeasure = {
  status: "known";
  value: number;
  unit: string;
  source: string;
};

export type UnknownMeasure = {
  status: "unknown";
  reason: string;
};

export type Measure = KnownMeasure | UnknownMeasure;

export type ImpactNode = {
  id: string;
  kind: ImpactKind;
  label_key: string;
  relation: ImpactRelation;
  dependency: ImpactDependency;
  depends_on: string[];
  overlap_group: string | null;
  delay_days: Measure;
  customer_price: Measure;
  internal_cost: Measure;
  currency: string | null;
  source_revision: string;
  source_present: boolean;
};

export type ChangeImpactGraph = {
  fixture_id: string | null;
  truncated: boolean;
  nodes: ImpactNode[];
};

export type ChangeOrderImpactSource = {
  id: string;
  title: string;
  description: string | null;
  updated_at: string;
  currency: string;
  schedule_delta_days: number | null;
  budget_delta_amount: number | null;
  customer_amount_delta: number | null;
  linked_document_id: string | null;
  linked_milestone_id: string | null;
};

export type ChangeImpactPreviewManager = {
  change_order_id: string;
  revision: string;
  digest: string;
  fixture_id: string | null;
  advisory: true;
  source_revoked: boolean;
  recorded_schedule_delta_days: Measure;
  recorded_customer_amount: Measure;
  recorded_internal_cost: Measure;
  calculated_delay_days: Measure;
  calculated_customer_price: Measure;
  calculated_internal_cost: Measure;
  currency: string;
  calendar: "project_day";
  consequences: ImpactNode[];
  notes: string[];
};

export type ChangeImpactConsequencePublic = Omit<ImpactNode, "internal_cost">;

export type ChangeImpactPreviewPublic = {
  change_order_id: string;
  revision: string;
  digest: string;
  fixture_id: string | null;
  advisory: true;
  source_revoked: boolean;
  recorded_schedule_delta_days: Measure;
  recorded_customer_amount: Measure;
  calculated_delay_days: Measure;
  calculated_customer_price: Measure;
  currency: string;
  calendar: "project_day";
  consequences: ChangeImpactConsequencePublic[];
  notes: string[];
};
