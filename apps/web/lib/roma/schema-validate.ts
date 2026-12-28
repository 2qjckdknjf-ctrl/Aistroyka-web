/**
 * ROMA Stage 2D: local JSON Schema subset validation for advisory fixtures.
 * This is not a production gate and does not grant merge, deploy, or execution authority.
 */

export type JsonSchema = {
  $schema?: string;
  $id?: string;
  title?: string;
  type?: string | string[];
  const?: unknown;
  enum?: unknown[];
  required?: string[];
  properties?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
  items?: JsonSchema;
  minItems?: number;
  minProperties?: number;
  minLength?: number;
  minimum?: number;
  maximum?: number;
  allOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  if?: JsonSchema;
  then?: JsonSchema;
  else?: JsonSchema;
};

export type SchemaValidation = {
  ok: boolean;
  errors: string[];
  advisory: true;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function typeMatches(type: string, value: unknown): boolean {
  switch (type) {
    case "object":
      return isPlainObject(value);
    case "array":
      return Array.isArray(value);
    case "string":
      return typeof value === "string";
    case "integer":
      return typeof value === "number" && Number.isInteger(value);
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "boolean":
      return typeof value === "boolean";
    case "null":
      return value === null;
    default:
      return false;
  }
}

function jsonEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function validateAgainstSchema(schema: JsonSchema, value: unknown, path = "$"): string[] {
  const errors: string[] = [];

  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((type) => typeMatches(type, value))) {
      errors.push(`${path}: expected ${types.join("|")}`);
      return errors;
    }
  }

  if ("const" in schema && !jsonEqual(schema.const, value)) {
    errors.push(`${path}: expected const ${JSON.stringify(schema.const)}`);
  }

  if (schema.enum && !schema.enum.some((item) => jsonEqual(item, value))) {
    errors.push(`${path}: value is not in enum`);
  }

  if (typeof value === "string" && typeof schema.minLength === "number" && value.length < schema.minLength) {
    errors.push(`${path}: minLength ${schema.minLength}`);
  }

  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum) {
      errors.push(`${path}: minimum ${schema.minimum}`);
    }
    if (typeof schema.maximum === "number" && value > schema.maximum) {
      errors.push(`${path}: maximum ${schema.maximum}`);
    }
  }

  if (Array.isArray(value)) {
    if (typeof schema.minItems === "number" && value.length < schema.minItems) {
      errors.push(`${path}: minItems ${schema.minItems}`);
    }
    if (schema.items) {
      value.forEach((item, index) => {
        errors.push(...validateAgainstSchema(schema.items as JsonSchema, item, `${path}[${index}]`));
      });
    }
  }

  if (isPlainObject(value)) {
    if (typeof schema.minProperties === "number" && Object.keys(value).length < schema.minProperties) {
      errors.push(`${path}: minProperties ${schema.minProperties}`);
    }
    for (const key of schema.required ?? []) {
      if (!(key in value)) errors.push(`${path}: missing ${key}`);
    }
    for (const [key, child] of Object.entries(value)) {
      const propertySchema =
        schema.properties && Object.prototype.hasOwnProperty.call(schema.properties, key)
          ? schema.properties[key]
          : undefined;
      if (propertySchema) {
        errors.push(...validateAgainstSchema(propertySchema, child, `${path}.${key}`));
        continue;
      }
      if (schema.additionalProperties === false) {
        errors.push(`${path}: unexpected ${key}`);
      } else if (isPlainObject(schema.additionalProperties)) {
        errors.push(...validateAgainstSchema(schema.additionalProperties, child, `${path}.${key}`));
      }
    }
  }

  for (const child of schema.allOf ?? []) {
    errors.push(...validateAgainstSchema(child, value, path));
  }

  if (schema.oneOf) {
    const matches = schema.oneOf.filter((child) => validateAgainstSchema(child, value, path).length === 0);
    if (matches.length !== 1) {
      errors.push(`${path}: expected exactly one matching schema`);
    }
  }

  if (schema.if) {
    const matched = validateAgainstSchema(schema.if, value, path).length === 0;
    if (matched && schema.then) errors.push(...validateAgainstSchema(schema.then, value, path));
    if (!matched && schema.else) errors.push(...validateAgainstSchema(schema.else, value, path));
  }

  return errors;
}

export function validateDocument(schema: JsonSchema, value: unknown): SchemaValidation {
  const errors = validateAgainstSchema(schema, value);
  return { ok: errors.length === 0, errors, advisory: true };
}

export function extractJsonFixture(raw: string): unknown {
  const fenced = raw.match(/```json\s*([\s\S]*?)```/);
  if (fenced) return JSON.parse(fenced[1]);
  return JSON.parse(raw);
}
