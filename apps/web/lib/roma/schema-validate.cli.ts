import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cataloguedFixturePairs, cataloguedRomaPaths, ROMA_STAGE2D_CATALOG } from "./schema-catalog";
import { extractJsonFixture, validateDocument, type JsonSchema } from "./schema-validate";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const allowedPaths = cataloguedRomaPaths();

function load(relativePath: string): unknown {
  if (!allowedPaths.has(relativePath) || relativePath.includes("..")) {
    throw new Error(`path is not a catalogued ROMA schema or fixture: ${relativePath}`);
  }
  return extractJsonFixture(readFileSync(join(repoRoot, relativePath), "utf8"));
}

let failed = 0;
for (const pair of cataloguedFixturePairs()) {
  const schemaId =
    ROMA_STAGE2D_CATALOG.find((entry) => entry.schemaPath === pair.schemaPath)?.schemaId ?? pair.schemaPath;
  const schema = load(pair.schemaPath) as JsonSchema;
  const result = validateDocument(schema, load(pair.fixturePath));
  if (result.ok) {
    console.log(`PASS ${schemaId} ${pair.fixturePath}`);
    continue;
  }
  failed += 1;
  console.error(`FAIL ${schemaId} ${pair.fixturePath}`);
  for (const error of result.errors) console.error(`  ${error}`);
}

if (failed > 0) {
  process.exit(1);
}
console.log("advisory schema validation complete; this is not a merge or deploy gate");
