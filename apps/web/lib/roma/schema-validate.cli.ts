import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cataloguedRomaPaths, ROMA_STAGE2D_CATALOG } from "./schema-catalog";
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
for (const entry of ROMA_STAGE2D_CATALOG) {
  const schema = load(entry.schemaPath) as JsonSchema;
  for (const fixture of entry.fixtures) {
    const result = validateDocument(schema, load(fixture));
    if (result.ok) {
      console.log(`PASS ${entry.schemaId} ${fixture}`);
      continue;
    }
    failed += 1;
    console.error(`FAIL ${entry.schemaId} ${fixture}`);
    for (const error of result.errors) console.error(`  ${error}`);
  }
}

if (failed > 0) {
  process.exit(1);
}
console.log("advisory schema validation complete; this is not a merge or deploy gate");
