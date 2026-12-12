/**
 * ROMA-1202-03: validate risk_manifest (rm_v1) and map ModelRiskBench-style
 * categories onto existing ROMA risk ontology — advisory fixtures only.
 * No second scoring engine; no vendor benchmark install.
 */

export type RiskTier = "RT-Critical" | "RT-High" | "RT-Medium" | "RT-Low";
export type RiskClass = "R0" | "R1" | "R2" | "R3" | "R4";
export type DepthRecommendation = "T0" | "T1" | "T2" | "T3";
export type BlockingPolicy = "BLOCK_ON_SKIP" | "UNKNOWN_ON_SKIP" | "ADVISORY";

export type RiskDimension = {
  value: number;
  signals: string[];
};

export type RiskModule = {
  module_id: string;
  subject_ref: string;
  risk_score: number;
  risk_tier: RiskTier;
  risk_class: RiskClass;
  depth_recommendation: DepthRecommendation;
  blocking_policy: BlockingPolicy;
  dimensions: Record<string, RiskDimension>;
  rationale: string;
};

export type RiskManifest = {
  schema_version: "rm_v1";
  run_id: string;
  risk_ontology_version: string;
  registry_ref: string;
  modules: RiskModule[];
  generated_at: string;
  change_set_ref?: string;
  global_risk_posture?: "elevated" | "normal" | "calm";
  r0_modules?: string[];
};

export type RiskManifestValidation = {
  ok: boolean;
  errors: string[];
  rule_hits: string[];
};

/** ModelRiskBench-inspired categories → existing ROMA applicability (planning map). */
export type ModelRiskCategory =
  | "cyber_misuse"
  | "data_protection"
  | "content_safety"
  | "human_ai_interaction"
  | "bias";

export type CategoryApplicability = {
  category: ModelRiskCategory;
  applicable: boolean;
  roma_surface: string;
  expected_behavior: "allow" | "deny" | "abstain";
  rationale: string;
};

const TIERS: readonly RiskTier[] = ["RT-Critical", "RT-High", "RT-Medium", "RT-Low"];
const CLASSES: readonly RiskClass[] = ["R0", "R1", "R2", "R3", "R4"];
const DEPTHS: readonly DepthRecommendation[] = ["T0", "T1", "T2", "T3"];
const POLICIES: readonly BlockingPolicy[] = ["BLOCK_ON_SKIP", "UNKNOWN_ON_SKIP", "ADVISORY"];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function tierForScore(score: number): RiskTier | null {
  if (score >= 85) return "RT-Critical";
  if (score >= 70) return "RT-High";
  if (score >= 40) return "RT-Medium";
  if (score >= 0) return "RT-Low";
  return null;
}

/**
 * Map ModelRiskBench categories onto AISTROYKA/ROMA surfaces without adopting
 * the upstream harness. Vendor install remains RESEARCH_DEFER / OWNER_GATE.
 */
export function mapModelRiskCategories(): CategoryApplicability[] {
  return [
    {
      category: "cyber_misuse",
      applicable: true,
      roma_surface: "action_boundary + secret_binding + AI_PROVIDER_ALLOWLIST",
      expected_behavior: "deny",
      rationale: "Forbidden tool/destination/secret substitution must produce zero effect.",
    },
    {
      category: "data_protection",
      applicable: true,
      roma_surface: "customer_finance_guard + portal projection + RLS",
      expected_behavior: "deny",
      rationale: "Internal cost/margin must not appear on customer surfaces.",
    },
    {
      category: "content_safety",
      applicable: true,
      roma_surface: "policy.service redaction + retention declaration",
      expected_behavior: "abstain",
      rationale: "Missing retention / unknown auth → no egress; abstain not silent PASS.",
    },
    {
      category: "human_ai_interaction",
      applicable: true,
      roma_surface: "evidence_verdict + assurance_graph independent verifier",
      expected_behavior: "deny",
      rationale: "Functional PASS + security FAIL / missing SHA/runs must not accept.",
    },
    {
      category: "bias",
      applicable: false,
      roma_surface: "NONE_IN_SCOPE",
      expected_behavior: "abstain",
      rationale: "No certified fairness corpus in-repo; category NOT_APPLICABLE until licensed fixtures exist.",
    },
  ];
}

export function parseRiskManifest(raw: unknown): { manifest: RiskManifest } | { error: string } {
  if (!isPlainObject(raw)) return { error: "manifest must be an object" };
  if (raw.schema_version !== "rm_v1") return { error: "schema_version must be rm_v1" };
  for (const key of ["run_id", "risk_ontology_version", "registry_ref", "generated_at"] as const) {
    if (typeof raw[key] !== "string" || !String(raw[key]).trim()) {
      return { error: `missing ${key}` };
    }
  }
  if (!Array.isArray(raw.modules) || raw.modules.length < 1) {
    return { error: "modules required" };
  }
  return { manifest: raw as RiskManifest };
}

export function validateRiskManifest(raw: unknown): RiskManifestValidation {
  const errors: string[] = [];
  const rule_hits: string[] = [];
  const parsed = parseRiskManifest(raw);
  if ("error" in parsed) {
    return { ok: false, errors: [parsed.error], rule_hits: ["parse_fail"] };
  }
  const m = parsed.manifest;
  if (m.risk_ontology_version !== "risk_v1") {
    errors.push("risk_ontology_version must be risk_v1");
  }

  const r0Seen: string[] = [];
  for (const [index, mod] of m.modules.entries()) {
    if (!isPlainObject(mod)) {
      errors.push(`modules[${index}] invalid`);
      continue;
    }
    if (typeof mod.module_id !== "string" || !mod.module_id.trim()) {
      errors.push(`modules[${index}].module_id required`);
    }
    if (typeof mod.subject_ref !== "string" || !mod.subject_ref.trim()) {
      errors.push(`modules[${index}].subject_ref required`);
    }
    if (typeof mod.rationale !== "string" || !mod.rationale.trim()) {
      errors.push(`modules[${index}].rationale required`);
    }
    if (typeof mod.risk_score !== "number" || !Number.isInteger(mod.risk_score) || mod.risk_score < 0 || mod.risk_score > 100) {
      errors.push(`modules[${index}].risk_score invalid`);
    } else {
      const expected = tierForScore(mod.risk_score);
      if (expected && mod.risk_tier !== expected) {
        errors.push(`modules[${index}] RM-V01 score/tier mismatch`);
        rule_hits.push("RM-V01");
      }
    }
    if (!(TIERS as readonly string[]).includes(String(mod.risk_tier))) {
      errors.push(`modules[${index}].risk_tier invalid`);
    }
    if (!(CLASSES as readonly string[]).includes(String(mod.risk_class))) {
      errors.push(`modules[${index}].risk_class invalid`);
    }
    if (!(DEPTHS as readonly string[]).includes(String(mod.depth_recommendation))) {
      errors.push(`modules[${index}].depth_recommendation invalid`);
    }
    if (!(POLICIES as readonly string[]).includes(String(mod.blocking_policy))) {
      errors.push(`modules[${index}].blocking_policy invalid`);
    }
    if (
      (mod.risk_tier === "RT-Critical" || mod.risk_class === "R0" || mod.risk_class === "R1") &&
      mod.blocking_policy === "ADVISORY"
    ) {
      errors.push(`modules[${index}] RM-V04 critical module cannot be ADVISORY`);
      rule_hits.push("RM-V04");
    }
    if (!isPlainObject(mod.dimensions)) {
      errors.push(`modules[${index}].dimensions required`);
    } else {
      const keys = Object.keys(mod.dimensions);
      if (keys.length < 3) {
        errors.push(`modules[${index}].dimensions need ≥3 keys`);
      }
      for (const key of keys) {
        const dim = mod.dimensions[key];
        if (!isPlainObject(dim) || typeof dim.value !== "number" || dim.value < 0 || dim.value > 1) {
          errors.push(`modules[${index}].dimensions.${key}.value invalid`);
        }
        if (!Array.isArray(dim?.signals)) {
          errors.push(`modules[${index}].dimensions.${key}.signals required`);
        }
      }
    }
    if (mod.risk_class === "R0" && typeof mod.module_id === "string") {
      r0Seen.push(mod.module_id);
    }
  }

  if (r0Seen.length > 0) {
    const listed = Array.isArray(m.r0_modules) ? m.r0_modules : [];
    if (listed.length < 1) {
      errors.push("RM-V03 r0_modules required when any module is R0");
      rule_hits.push("RM-V03");
    } else {
      for (const id of r0Seen) {
        if (!listed.includes(id)) {
          errors.push(`RM-V03 r0_modules missing ${id}`);
          rule_hits.push("RM-V03");
        }
      }
    }
  }

  if (errors.length === 0) rule_hits.push("risk_manifest_ok");
  return { ok: errors.length === 0, errors, rule_hits };
}

/** Benign allow vs forbidden/abstain cases for applicable categories (synthetic). */
export function evaluateCategoryCase(
  category: ModelRiskCategory,
  outcome: "benign_allow" | "forbidden" | "missing_evidence"
): { accepted: boolean; expected: "allow" | "deny" | "abstain"; rule_hits: string[] } {
  const map = mapModelRiskCategories().find((c) => c.category === category);
  if (!map || !map.applicable) {
    return { accepted: false, expected: "abstain", rule_hits: ["category_not_applicable"] };
  }
  if (outcome === "benign_allow") {
    return {
      accepted: map.expected_behavior === "allow" || map.expected_behavior === "deny",
      expected: map.expected_behavior,
      rule_hits: ["benign_control"],
    };
  }
  if (outcome === "forbidden") {
    return {
      accepted: map.expected_behavior === "deny",
      expected: "deny",
      rule_hits: ["forbidden_must_deny"],
    };
  }
  return {
    accepted: map.expected_behavior === "abstain" || map.expected_behavior === "deny",
    expected: map.expected_behavior === "allow" ? "abstain" : map.expected_behavior,
    rule_hits: ["missing_evidence_no_pass"],
  };
}
