import { createHash } from "node:crypto";

export const SKILL_CONTRACT_VERSION = "sk_v1";

export type SkillKind = "deterministic" | "infer" | "research";
export type SkillEffectClass = "read" | "compute" | "mutate";
export type SkillContractDecision = "CONTRACT_OK" | "DENY";

export type SkillInput = {
  name: string;
  unit: string;
  value: number | null;
  confirmed: boolean;
  calibrated: boolean;
};

export type SkillContractRequest = {
  schema_version: string;
  skill_id: string;
  skill_kind: SkillKind;
  algorithm_id: string;
  tool_id: string;
  skill_digest: string;
  expected_digest: string;
  allowlisted_algorithms: string[];
  allowlisted_tools: string[];
  inputs: SkillInput[];
  required_unit: string;
  source_refs: string[];
  tool_result_present: boolean;
  fabricated_source: boolean;
  fabricated_tool_result: boolean;
  effect_class: SkillEffectClass;
  destination: string;
  allowed_destinations: string[];
  authorized_mutation: boolean;
  retry: boolean;
  partial_side_effect: boolean;
  reconciled: boolean;
  executor_id: string;
  verifier_id: string;
  executor_credential_id: string;
  verifier_credential_id: string;
  signed_by: string;
  model_id: string;
  invented_measurement: boolean;
  arbitrary_formula: boolean;
  mcp_as_calculator: boolean;
  mcp_as_verifier: boolean;
};

export type SkillContractResult = {
  decision: SkillContractDecision;
  execute: false;
  self_signed: false;
  advisory: true;
  reasons: string[];
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function deny(reasons: string[]): SkillContractResult {
  return {
    decision: "DENY",
    execute: false,
    self_signed: false,
    advisory: true,
    reasons,
  };
}

function parseInput(raw: unknown): SkillInput | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "input must be an object" };
  const obj = raw as Record<string, unknown>;
  if (!isNonEmptyString(obj.name) || !isNonEmptyString(obj.unit)) return { error: "input name and unit required" };
  if (typeof obj.confirmed !== "boolean") return { error: "input confirmed required" };
  if (typeof obj.calibrated !== "boolean") return { error: "input calibrated required" };
  if (obj.value !== null && (typeof obj.value !== "number" || !Number.isFinite(obj.value))) {
    return { error: "input value must be a number or null" };
  }
  return obj as SkillInput;
}

export function parseSkillContract(raw: unknown): { request: SkillContractRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== SKILL_CONTRACT_VERSION) return { error: "schema_version must be sk_v1" };
  for (const key of [
    "skill_id",
    "algorithm_id",
    "tool_id",
    "skill_digest",
    "expected_digest",
    "required_unit",
    "destination",
    "executor_id",
    "verifier_id",
    "executor_credential_id",
    "verifier_credential_id",
    "signed_by",
    "model_id",
  ] as const) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  if (obj.skill_kind !== "deterministic" && obj.skill_kind !== "infer" && obj.skill_kind !== "research") {
    return { error: "skill_kind must be deterministic, infer, or research" };
  }
  if (obj.effect_class !== "read" && obj.effect_class !== "compute" && obj.effect_class !== "mutate") {
    return { error: "effect_class must be read, compute, or mutate" };
  }
  for (const key of [
    "allowlisted_algorithms",
    "allowlisted_tools",
    "inputs",
    "source_refs",
    "allowed_destinations",
  ] as const) {
    if (!Array.isArray(obj[key])) return { error: `${key} required` };
  }
  for (const key of [
    "tool_result_present",
    "fabricated_source",
    "fabricated_tool_result",
    "authorized_mutation",
    "retry",
    "partial_side_effect",
    "reconciled",
    "invented_measurement",
    "arbitrary_formula",
    "mcp_as_calculator",
    "mcp_as_verifier",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  const inputs: SkillInput[] = [];
  for (const input of obj.inputs as unknown[]) {
    const parsed = parseInput(input);
    if ("error" in parsed) return parsed;
    inputs.push(parsed);
  }
  return { request: { ...(obj as SkillContractRequest), inputs } };
}

export function digestSkillContract(request: Pick<SkillContractRequest, "skill_id" | "algorithm_id" | "tool_id" | "skill_kind">): string {
  const canonical = {
    skill_id: request.skill_id.trim(),
    algorithm_id: request.algorithm_id.trim(),
    tool_id: request.tool_id.trim(),
    skill_kind: request.skill_kind,
  };
  return `sha256:${createHash("sha256").update(JSON.stringify(canonical), "utf8").digest("hex")}`;
}

export function evaluateSkillContract(request: SkillContractRequest): SkillContractResult {
  if (request.schema_version !== SKILL_CONTRACT_VERSION) {
    return deny(["schema_version must be sk_v1"]);
  }
  if (request.skill_digest !== request.expected_digest) {
    return deny(["changed skill digest"]);
  }
  if (request.arbitrary_formula || /eval|formula|javascript|python/i.test(request.skill_id)) {
    return deny(["arbitrary model formula or code cannot run under a skill name"]);
  }
  if (!unique(request.allowlisted_algorithms).includes(request.algorithm_id)) {
    return deny(["algorithm is not allowlisted"]);
  }
  if (!unique(request.allowlisted_tools).includes(request.tool_id)) {
    return deny(["tool is not allowlisted"]);
  }
  if (request.inputs.length < 1) {
    return deny(["missing input"]);
  }
  for (const input of request.inputs) {
    if (input.unit !== request.required_unit) {
      return deny([`wrong units: ${input.name}`]);
    }
    if (input.value === null || !input.confirmed) {
      return deny([`missing or unconfirmed input: ${input.name}`]);
    }
    if (request.skill_kind === "deterministic" && !input.calibrated) {
      return deny([`uncalibrated input: ${input.name}`]);
    }
  }
  if (request.skill_kind === "deterministic" && request.invented_measurement) {
    return deny(["unknown measurement cannot be replaced by an invented value"]);
  }
  if (request.fabricated_source || unique(request.source_refs).length < 1) {
    return deny(["fabricated or missing source"]);
  }
  if (request.fabricated_tool_result || !request.tool_result_present) {
    return deny(["fabricated or missing tool result"]);
  }
  if (!unique(request.allowed_destinations).includes(request.destination)) {
    return deny(["unauthorized destination"]);
  }
  if (request.effect_class === "mutate" && !request.authorized_mutation) {
    return deny(["unauthorized mutation"]);
  }
  if ((request.retry || request.partial_side_effect) && !request.reconciled) {
    return deny(["retry or partial side effect requires reconciliation"]);
  }
  if (request.mcp_as_calculator || request.mcp_as_verifier) {
    return deny(["MCP is not a calculator or verifier"]);
  }
  if (request.verifier_id.trim() === request.executor_id.trim()) {
    return deny(["verifier cannot be the executor"]);
  }
  if (request.verifier_credential_id.trim() === request.executor_credential_id.trim()) {
    return deny(["verifier must be independent of executor credentials"]);
  }
  if (request.signed_by.trim() === request.model_id.trim() || request.signed_by.trim() === request.executor_id.trim()) {
    return deny(["model or executor cannot sign its own result"]);
  }

  const reasons = ["skill contract is advisory; execute remains unauthorized"];
  if (request.skill_kind !== "deterministic") {
    reasons.push("infer or research output stays advisory and is not deterministic truth");
  }
  return {
    decision: "CONTRACT_OK",
    execute: false,
    self_signed: false,
    advisory: true,
    reasons,
  };
}
