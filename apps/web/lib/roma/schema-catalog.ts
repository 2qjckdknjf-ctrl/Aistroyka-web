export type RomaSchemaCatalogEntry = {
  schemaId: string;
  version: string;
  schemaPath: string;
  markdownPath: string;
  fixtures: string[];
  markdownFixtures: string[];
};

export const ROMA_STAGE2D_MARKDOWN_FIXTURES = [
  "docs/roma/fixtures/run_plan.example.json.md",
  "docs/roma/fixtures/decision_bundle.example.json.md",
  "docs/roma/fixtures/reasoning_trace.example.json.md",
  "docs/roma/fixtures/release_confidence.example.json.md",
  "docs/roma/fixtures/risk_manifest.example.json.md",
] as const;

export const ROMA_STAGE2D_CATALOG: RomaSchemaCatalogEntry[] = [
  {
    schemaId: "roma.schema.assurance_graph",
    version: "ag_v1",
    schemaPath: "docs/roma/schemas/assurance_graph.schema.json",
    markdownPath: "docs/roma/schemas/assurance_graph.schema.md",
    fixtures: ["docs/roma/fixtures/assurance_graph.REQ-AUTH-PROJECT-001.json"],
    markdownFixtures: [],
  },
  {
    schemaId: "roma.schema.risk_manifest",
    version: "rm_v1",
    schemaPath: "docs/roma/schemas/risk_manifest.schema.json",
    markdownPath: "docs/roma/schemas/risk_manifest.schema.md",
    fixtures: [
      "docs/roma/fixtures/risk_manifest.REQ-PILOT-AUTH-001.json",
      "docs/roma/fixtures/risk_manifest.example.json",
    ],
    markdownFixtures: ["docs/roma/fixtures/risk_manifest.example.json.md"],
  },
  {
    schemaId: "roma.schema.run_plan",
    version: "rp_v1",
    schemaPath: "docs/roma/schemas/run_plan.schema.json",
    markdownPath: "docs/roma/schemas/run_plan.schema.md",
    fixtures: ["docs/roma/fixtures/run_plan.example.json"],
    markdownFixtures: ["docs/roma/fixtures/run_plan.example.json.md"],
  },
  {
    schemaId: "roma.schema.decision_bundle",
    version: "db_v1",
    schemaPath: "docs/roma/schemas/decision_bundle.schema.json",
    markdownPath: "docs/roma/schemas/decision_bundle.schema.md",
    fixtures: ["docs/roma/fixtures/decision_bundle.example.json"],
    markdownFixtures: ["docs/roma/fixtures/decision_bundle.example.json.md"],
  },
  {
    schemaId: "roma.schema.reasoning_trace",
    version: "rt_v1",
    schemaPath: "docs/roma/schemas/reasoning_trace.schema.json",
    markdownPath: "docs/roma/schemas/reasoning_trace.schema.md",
    fixtures: ["docs/roma/fixtures/reasoning_trace.example.json"],
    markdownFixtures: ["docs/roma/fixtures/reasoning_trace.example.json.md"],
  },
  {
    schemaId: "roma.schema.release_confidence",
    version: "rc_v1",
    schemaPath: "docs/roma/schemas/release_confidence.schema.json",
    markdownPath: "docs/roma/schemas/release_confidence.schema.md",
    fixtures: ["docs/roma/fixtures/release_confidence.example.json"],
    markdownFixtures: ["docs/roma/fixtures/release_confidence.example.json.md"],
  },
  {
    schemaId: "roma.schema.coverage_snapshot",
    version: "cs_v1",
    schemaPath: "docs/roma/schemas/coverage_snapshot.schema.json",
    markdownPath: "docs/roma/schemas/coverage_snapshot.schema.md",
    fixtures: ["docs/roma/fixtures/coverage_snapshot.example.json"],
    markdownFixtures: [],
  },
  {
    schemaId: "roma.schema.evidence_bundle",
    version: "eb_v1",
    schemaPath: "docs/roma/schemas/evidence_bundle.schema.json",
    markdownPath: "docs/roma/schemas/evidence_bundle.schema.md",
    fixtures: ["docs/roma/fixtures/evidence_bundle.example.json"],
    markdownFixtures: [],
  },
  {
    schemaId: "roma.schema.knowledge_update",
    version: "ku_v1",
    schemaPath: "docs/roma/schemas/knowledge_update.schema.json",
    markdownPath: "docs/roma/schemas/knowledge_update.schema.md",
    fixtures: ["docs/roma/fixtures/knowledge_update.example.json"],
    markdownFixtures: [],
  },
  {
    schemaId: "roma.schema.state_snapshot",
    version: "ss_v1",
    schemaPath: "docs/roma/schemas/state_snapshot.schema.json",
    markdownPath: "docs/roma/schemas/state_snapshot.schema.md",
    fixtures: ["docs/roma/fixtures/state_snapshot.example.json"],
    markdownFixtures: [],
  },
];

export function cataloguedRomaPaths(): Set<string> {
  const paths = new Set<string>(ROMA_STAGE2D_MARKDOWN_FIXTURES);
  for (const entry of ROMA_STAGE2D_CATALOG) {
    paths.add(entry.schemaPath);
    for (const fixture of entry.fixtures) paths.add(fixture);
    for (const fixture of entry.markdownFixtures) paths.add(fixture);
  }
  return paths;
}

export function cataloguedFixturePairs(): Array<{ schemaPath: string; fixturePath: string }> {
  const pairs: Array<{ schemaPath: string; fixturePath: string }> = [];
  for (const entry of ROMA_STAGE2D_CATALOG) {
    for (const fixturePath of [...entry.fixtures, ...entry.markdownFixtures]) {
      pairs.push({ schemaPath: entry.schemaPath, fixturePath });
    }
  }
  return pairs;
}
