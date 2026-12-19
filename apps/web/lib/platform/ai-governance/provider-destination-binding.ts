/**
 * AIST adapter for ROMA-1202-02: fail closed before substituting a provider credential
 * onto an outbound request whose destination is not the approved provider endpoint.
 * References never carry secret values. Growth still owns any shared broker.
 */

import { evaluateSecretSubstitution, type SecretBindingDestination } from "./secret-binding";

export type BoundAiProvider = "openai" | "anthropic" | "gemini";

const APPROVED_DESTINATIONS: Record<BoundAiProvider, SecretBindingDestination> = {
  openai: { scheme: "https", host: "api.openai.com", pathPrefix: "/v1" },
  anthropic: { scheme: "https", host: "api.anthropic.com", pathPrefix: "/v1" },
  gemini: { scheme: "https", host: "generativelanguage.googleapis.com", pathPrefix: "/" },
};

const POLICY_REVISION = "ai-provider-destination.v1";
const KIT_DIGEST = "aistroyka-builtin-ai-provider";
const CALL_TTL_MS = 60_000;

export class ProviderDestinationBindingError extends Error {
  readonly ruleHits: string[];

  constructor(ruleHits: string[]) {
    super("AI provider destination binding denied");
    this.name = "ProviderDestinationBindingError";
    this.ruleHits = ruleHits;
  }
}

export function destinationFromUrl(url: string): SecretBindingDestination | null {
  try {
    const parsed = new URL(url);
    return {
      scheme: parsed.protocol.replace(":", ""),
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : null,
      pathPrefix: parsed.pathname || "/",
    };
  } catch {
    return null;
  }
}

export function assertAiProviderDestinationBinding(input: {
  provider: BoundAiProvider;
  url: string;
  tenantId?: string | null;
  nowMs?: number;
}): void {
  const actual = destinationFromUrl(input.url);
  const approved = APPROVED_DESTINATIONS[input.provider];
  const nowMs = input.nowMs ?? Date.now();
  const decision = evaluateSecretSubstitution({
    reference: {
      referenceId: `builtin-${input.provider}`,
      tenantId: input.tenantId?.trim() || "unscoped",
      principalId: "server-runtime",
      toolId: `provider.${input.provider}`,
      kitDigest: KIT_DIGEST,
      destination: approved,
      policyRevision: POLICY_REVISION,
      expiresAtMs: nowMs + CALL_TTL_MS,
    },
    toolId: `provider.${input.provider}`,
    kitDigest: KIT_DIGEST,
    destination: actual ?? { scheme: "", host: "" },
    policyRevision: POLICY_REVISION,
    nowMs,
  });
  if (decision.decision !== "allow") {
    throw new ProviderDestinationBindingError(decision.rule_hits);
  }
}
