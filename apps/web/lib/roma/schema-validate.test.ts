import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { cataloguedFixturePairs, cataloguedRomaPaths, ROMA_STAGE2D_CATALOG } from "./schema-catalog";
import { extractJsonFixture, validateDocument, type JsonSchema } from "./schema-validate";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const allowedPaths = cataloguedRomaPaths();

function loadJson(relativePath: string): unknown {
  if (!allowedPaths.has(relativePath) || relativePath.includes("..")) {
    throw new Error(`path is not a catalogued ROMA schema or fixture: ${relativePath}`);
  }
  return extractJsonFixture(readFileSync(join(repoRoot, relativePath), "utf8"));
}

describe("ROMA Stage 2D machine schema validation", () => {
  it("validates every catalogued Stage 2B fixture against its JSON Schema", () => {
    for (const pair of cataloguedFixturePairs()) {
      const schema = loadJson(pair.schemaPath) as JsonSchema;
      const result = validateDocument(schema, loadJson(pair.fixturePath));
      expect(result.advisory).toBe(true);
      expect(result.errors, `${pair.schemaPath} ${pair.fixturePath}`).toEqual([]);
      expect(result.ok).toBe(true);
    }
  });

  it("extracts JSON from every Stage 2B markdown fixture and matches the machine copies", () => {
    for (const entry of ROMA_STAGE2D_CATALOG) {
      for (const markdownPath of entry.markdownFixtures) {
        const machinePath = markdownPath.replace(/\.md$/, "");
        expect(entry.fixtures).toContain(machinePath);
        expect(loadJson(markdownPath)).toEqual(loadJson(machinePath));
      }
    }
  });

  it("rejects a missing required field", () => {
    const schema = loadJson("docs/roma/schemas/run_plan.schema.json") as JsonSchema;
    const fixture = loadJson("docs/roma/fixtures/run_plan.example.json") as Record<string, unknown>;
    delete fixture.plan_id;
    const result = validateDocument(schema, fixture);
    expect(result.ok).toBe(false);
    expect(result.errors.some((item) => item.includes("missing plan_id"))).toBe(true);
  });

  it("rejects advisory_only false on a decision bundle", () => {
    const schema = loadJson("docs/roma/schemas/decision_bundle.schema.json") as JsonSchema;
    const fixture = {
      ...(loadJson("docs/roma/fixtures/decision_bundle.example.json") as Record<string, unknown>),
      advisory_only: false,
    };
    const result = validateDocument(schema, fixture);
    expect(result.ok).toBe(false);
  });

  it("rejects a risk manifest module with fewer than three dimensions", () => {
    const schema = loadJson("docs/roma/schemas/risk_manifest.schema.json") as JsonSchema;
    const fixture = loadJson("docs/roma/fixtures/risk_manifest.example.json") as {
      modules: Array<{ dimensions: Record<string, unknown> }>;
    };
    fixture.modules[1].dimensions = {
      security_exposure: { value: 0.9, signals: ["signed_url"] },
      data_sensitivity: { value: 0.75, signals: ["field_photos"] },
    };
    const result = validateDocument(schema, fixture);
    expect(result.ok).toBe(false);
    expect(result.errors.some((item) => item.includes("minProperties 3"))).toBe(true);
  });

  it("rejects a full reasoning trace that is missing a required question", () => {
    const schema = loadJson("docs/roma/schemas/reasoning_trace.schema.json") as JsonSchema;
    const fixture = loadJson("docs/roma/fixtures/reasoning_trace.example.json") as {
      questions: Record<string, unknown>;
    };
    delete fixture.questions.impact;
    const result = validateDocument(schema, fixture);
    expect(result.ok).toBe(false);
  });
});
