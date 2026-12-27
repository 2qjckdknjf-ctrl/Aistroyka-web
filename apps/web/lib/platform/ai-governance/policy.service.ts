/**
 * AI governance: run policy, record decision, return allow/block/degrade.
 * Every AI request produces an audited policy decision (ai_policy_decisions).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { evaluatePolicy } from "./policy.rules";
import type { PolicyContext, PolicyResult } from "./policy.types";
import { getPrivacySettings } from "@/lib/platform/privacy/privacy.service";
import { containsSecrets } from "./secret-detection";
import {
  getInferenceRetentionMode,
  retentionBlocksEgress,
  retentionRuleHit,
} from "./inference-retention";
import { evaluateTransitiveAuthorization } from "./transitive-authorization";

export type { PolicyResult, PolicyDecision } from "./policy.types";
export { detectSecrets, containsSecrets } from "./secret-detection";
export {
  getInferenceRetentionMode,
  requireRetentionDeclaration,
  retentionBlocksEgress,
  retentionRuleHit,
} from "./inference-retention";
export { evaluateTransitiveAuthorization } from "./transitive-authorization";
export type {
  AuthorizationHop,
  AuthorizationMandate,
  DataClassification,
  HandoffDestination,
  TransitiveAuthorizationResult,
} from "./transitive-authorization";

const POLICY_VERSION = "1.0";

/** Trusted media URL hosts in enforcing modes (comma-separated env). Empty = allow all. */
function getTrustedImageHosts(): string[] {
  const raw = (process.env.AI_TRUSTED_IMAGE_HOSTS ?? "").trim();
  if (!raw) return [];
  return raw.split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
}

/**
 * Strip query/hash before secret scan. Supabase signed URLs embed JWTs in `?token=eyJ…`
 * which must not fail-closed the media egress path (still scan prompts fully).
 */
export function mediaUrlForSecretScan(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return url;
  }
}

/** Run policy and persist decision. Returns result with decisionId; callers must check result.decision before running AI. */
export async function runPolicy(
  supabase: SupabaseClient,
  ctx: PolicyContext,
  traceId?: string | null
): Promise<PolicyResult> {
  let result = evaluatePolicy(ctx);
  const retentionMode = getInferenceRetentionMode();
  result = {
    ...result,
    rule_hits: [...result.rule_hits, retentionRuleHit(retentionMode)],
  };
  // Degraded requests still reach providers, so every egress gate applies to them.
  if (result.decision !== "block" && retentionBlocksEgress(retentionMode)) {
    result = {
      decision: "block",
      rule_hits: [...result.rule_hits, "retention_undeclared_or_blocked"],
      model_tier: result.model_tier,
    };
  }
  if (result.decision !== "block") {
    if (
      containsSecrets(
        mediaUrlForSecretScan(ctx.image_url),
        mediaUrlForSecretScan(ctx.video_url),
        ctx.system_prompt,
        ctx.user_message,
        ctx.egress_text
      )
    ) {
      result = {
        decision: "block",
        rule_hits: [...result.rule_hits, "secret_detected"],
        model_tier: result.model_tier,
      };
    }
  }
  if (result.decision !== "block") {
    for (const mediaUrl of [ctx.image_url, ctx.video_url]) {
      if (!mediaUrl) continue;
      const piiResult = await checkPiiMediaUrl(supabase, ctx.tenant_id, mediaUrl);
      if (!piiResult.allowed) {
        result = {
          decision: "block",
          rule_hits: [...result.rule_hits, piiResult.rule_hit ?? "pii_strict_block"],
          model_tier: result.model_tier,
        };
        break;
      }
    }
  }
  if (result.decision !== "block" && ctx.handoff) {
    // A self-consistent chain for another tenant does not authorize this request.
    const handoff = ctx.handoff.mandate?.tenantId !== ctx.tenant_id
      ? { decision: "block" as const, rule_hits: ["mandate_tenant_mismatch"] }
      : evaluateTransitiveAuthorization(ctx.handoff.mandate, ctx.handoff.hops);
    result = {
      decision: handoff.decision === "allow" ? result.decision : "block",
      rule_hits: [...result.rule_hits, ...handoff.rule_hits],
      model_tier: result.model_tier,
    };
  }
  const decisionId = await recordPolicyDecision(
    supabase,
    ctx.tenant_id,
    result.decision,
    result.rule_hits,
    traceId
  );
  // Privileged AI admission requires a durable audit row. Persist outage must
  // not leave allow/degrade in force — callers already fail closed on block.
  if (!decisionId) {
    const rule_hits = result.rule_hits.includes("audit_persist_failed")
      ? result.rule_hits
      : [...result.rule_hits, "audit_persist_failed"];
    if (result.decision !== "block") {
      return {
        ...result,
        decision: "block",
        rule_hits,
        decisionId: null,
      };
    }
    return { ...result, rule_hits, decisionId: null };
  }
  return { ...result, decisionId };
}

/** Minimal PII hook: enforce (or legacy strict) + untrusted media URL host => block. */
async function checkPiiMediaUrl(
  supabase: SupabaseClient,
  tenantId: string,
  mediaUrl: string
): Promise<{ allowed: boolean; rule_hit?: string }> {
  const settings = await getPrivacySettings(supabase, tenantId);
  // The persisted schema uses enforce. Preserve legacy strict handling and audit rule names.
  if (!settings || (settings.pii_mode !== "enforce" && settings.pii_mode !== "strict")) {
    return { allowed: true };
  }
  let host: string;
  try {
    host = new URL(mediaUrl).hostname.toLowerCase();
  } catch {
    return { allowed: false, rule_hit: "pii_strict_invalid_image_url" };
  }
  const trusted = getTrustedImageHosts();
  if (trusted.length === 0) return { allowed: true };
  if (trusted.includes(host)) return { allowed: true };
  return { allowed: false, rule_hit: "pii_strict_untrusted_image_host" };
}

/** Synchronous policy check (no persist). Use with recordPolicyDecision after. */
export function checkPolicy(ctx: {
  tenant_id: string;
  tier: string;
  resource_type?: "media" | "report";
  image_count?: number;
  image_size_bytes?: number;
  video_size_bytes?: number | null;
  trace_id?: string | null;
}): PolicyResult {
  return evaluatePolicy({
    tenant_id: ctx.tenant_id,
    subscription_tier: ctx.tier,
    resource_type: ctx.resource_type,
    image_count: ctx.image_count,
    image_size_bytes: ctx.image_size_bytes,
    video_size_bytes: ctx.video_size_bytes ?? undefined,
  });
}

/** Persist policy decision to ai_policy_decisions. Returns inserted id or null. */
export async function recordPolicyDecision(
  supabase: SupabaseClient,
  tenantId: string,
  decision: string,
  ruleHits: string[],
  traceId?: string | null
): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from("ai_policy_decisions")
      .insert({
        tenant_id: tenantId,
        trace_id: traceId ?? null,
        decision,
        rule_hits: ruleHits,
      })
      .select("id")
      .single();
    if (error || !data) return null;
    return (data as { id: string }).id;
  } catch {
    return null;
  }
}
