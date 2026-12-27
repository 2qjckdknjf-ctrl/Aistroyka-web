/**
 * Anthropic vision provider. Uses ANTHROPIC_API_KEY and ANTHROPIC_VISION_MODEL.
 * Optional: if key missing, returns null (unavailable). Never logs secrets.
 */

import {
  CONSTRUCTION_VISION_SYSTEM_PROMPT,
  CONSTRUCTION_VISION_USER_MESSAGE,
} from "@/lib/ai/prompts";
import { resolveAiProviderCredentials } from "@/lib/platform/ai/credentials/resolve-ai-provider-credentials";
import { assertAiProviderDestinationBinding } from "@/lib/platform/ai-governance/provider-destination-binding";
import type { VisionResult, VisionOptions } from "./provider.interface";
import { ProviderRequestError } from "./provider.errors";

const NAME = "anthropic";
const DEFAULT_MODEL = "claude-sonnet-4-20250514";
const TIMEOUT_MS = 85_000;
const IMAGE_FETCH_TIMEOUT_MS = 15_000;
const ANTHROPIC_VERSION = "2023-06-01";

async function fetchImageAsBase64(imageUrl: string): Promise<{ data: string; mediaType: string }> {
  const res = await fetch(imageUrl, {
    signal: AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new ProviderRequestError(`Image fetch failed: ${res.status}`, "invalid_input");
  const contentType = res.headers.get("content-type") ?? "";
  const mediaType = contentType.includes("png")
    ? "image/png"
    : contentType.includes("webp")
      ? "image/webp"
      : contentType.includes("gif")
        ? "image/gif"
        : "image/jpeg";
  const buf = await res.arrayBuffer();
  const data = Buffer.from(buf).toString("base64");
  return { data, mediaType };
}

function getConfig(tenantId?: string | null): { apiKey: string; model: string } {
  const apiKey = resolveAiProviderCredentials("anthropic", tenantId ?? null).apiKey ?? "";
  const model =
    (process.env.ANTHROPIC_VISION_MODEL ?? DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  return { apiKey, model };
}

function mapToProviderError(e: unknown, statusCode?: number): ProviderRequestError {
  if (e instanceof ProviderRequestError) return e;
  const msg = e instanceof Error ? e.message : "Anthropic request failed";
  if (msg.toLowerCase().includes("timeout") || msg.toLowerCase().includes("aborted"))
    return new ProviderRequestError(msg, "timeout", statusCode);
  if (statusCode === 401 || statusCode === 403)
    return new ProviderRequestError(msg, "auth", statusCode);
  if (statusCode === 429) return new ProviderRequestError(msg, "rate_limit", statusCode);
  if (statusCode && statusCode >= 400 && statusCode < 500)
    return new ProviderRequestError(msg, "invalid_input", statusCode);
  if (statusCode && statusCode >= 500)
    return new ProviderRequestError(msg, "server_error", statusCode);
  return new ProviderRequestError(msg, "unknown", statusCode);
}

export async function invokeVision(
  imageUrl: string,
  options?: VisionOptions
): Promise<VisionResult | null> {
  const { apiKey, model } = getConfig(options?.tenantId);
  if (!apiKey) return null;

  const resolvedModel = options?.model ?? model;
  const maxTokens = options?.maxTokens ?? 1024;
  const systemPrompt = options?.systemPrompt ?? CONSTRUCTION_VISION_SYSTEM_PROMPT;
  const userMessage = options?.userMessage ?? CONSTRUCTION_VISION_USER_MESSAGE;

  const { data: imageBase64, mediaType } = await fetchImageAsBase64(imageUrl);
  const body = {
    model: resolvedModel,
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: [
      {
        role: "user" as const,
        content: [
          { type: "text" as const, text: userMessage },
          {
            type: "image" as const,
            source: {
              type: "base64" as const,
              media_type: mediaType,
              data: imageBase64,
            },
          },
        ],
      },
    ],
  };

  let res: Response;
  try {
    const anthropicUrl = "https://api.anthropic.com/v1/messages";
    assertAiProviderDestinationBinding({
      provider: "anthropic",
      url: anthropicUrl,
      tenantId: options?.tenantId ?? null,
    });
    res = await fetch(anthropicUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": ANTHROPIC_VERSION,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw mapToProviderError(e);
  }

  const data = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
    usage?: { input_tokens?: number; output_tokens?: number };
    error?: { type?: string; message?: string };
  };

  if (!res.ok) {
    const msg = data?.error?.message ?? `Anthropic ${res.status}`;
    throw mapToProviderError(new Error(msg), res.status);
  }

  const textBlock = data.content?.find((b) => b.type === "text");
  const content = textBlock?.text?.trim();
  if (!content) throw new ProviderRequestError("Empty Anthropic response", "unknown");

  const usage = data.usage;
  const inputTokens = usage?.input_tokens ?? 0;
  const outputTokens = usage?.output_tokens ?? 0;

  const result: VisionResult = {
    content,
    usage: {
      prompt_tokens: inputTokens,
      completion_tokens: outputTokens,
      total_tokens: inputTokens + outputTokens,
    },
    providerUsed: NAME,
    modelUsed: resolvedModel,
  };
  return result;
}

export const anthropicProvider = {
  name: NAME,
  invokeVision,
};
