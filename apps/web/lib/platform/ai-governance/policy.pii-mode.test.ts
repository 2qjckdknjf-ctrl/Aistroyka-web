import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrivacySettingsRow } from "@/lib/platform/privacy/pii.types";
import type { PolicyContext } from "./policy.types";
import { runPolicy } from "./policy.service";

vi.mock("@/lib/platform/privacy/privacy.service", () => ({
  getPrivacySettings: vi.fn(),
}));

const { getPrivacySettings } = await import("@/lib/platform/privacy/privacy.service");

// Use the database-supported mode, not only the legacy string fixture.
const enforcingSettings = {
  pii_mode: "enforce",
  redact_ai_prompts: false,
  allow_exports: true,
} satisfies Pick<PrivacySettingsRow, "pii_mode" | "redact_ai_prompts" | "allow_exports">;

const insert = vi.fn();
const supabase = { from: vi.fn(() => ({ insert })) } as any;
const context: PolicyContext = {
  tenant_id: "tenant-pii",
  subscription_tier: "free",
  resource_type: "media",
  image_count: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AI_INFERENCE_RETENTION_MODE", "ephemeral_no_train_declared");
  vi.stubEnv("AI_REQUIRE_RETENTION_DECLARATION", "true");
  vi.stubEnv("AI_TRUSTED_IMAGE_HOSTS", " TRUSTED.EXAMPLE.COM , cdn.example.com ");
  vi.mocked(getPrivacySettings).mockResolvedValue(enforcingSettings);
  insert.mockReturnValue({
    select: () => ({
      single: async () => ({ data: { id: "pii-decision" }, error: null }),
    }),
  });
});

afterEach(() => vi.unstubAllEnvs());

describe.each(["enforce", "strict"])("media PII host mode %s", (mode) => {
  beforeEach(() => {
    vi.mocked(getPrivacySettings).mockResolvedValue({ ...enforcingSettings, pii_mode: mode });
  });

  describe.each([
    ["free", "allow"],
    ["custom-plan", "degrade"],
  ] as const)("initial policy tier %s", (tier, safeDecision) => {
    const tierContext = { ...context, subscription_tier: tier };

    it.each(["image_url", "video_url"] as const)("blocks and audits an untrusted %s", async (field) => {
      const result = await runPolicy(supabase, {
        ...tierContext, [field]: "https://untrusted.example.net/private-media",
      }, "trace-pii");
      expect(result.decision).toBe("block");
      expect(result.decisionId).toBe("pii-decision");
      expect(result.rule_hits).toContain("pii_strict_untrusted_image_host");
      expect(getPrivacySettings).toHaveBeenCalledWith(supabase, "tenant-pii");
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({
        tenant_id: "tenant-pii",
        trace_id: "trace-pii",
        decision: "block",
        rule_hits: expect.arrayContaining(["pii_strict_untrusted_image_host"]),
      }));
    });

    it.each([
      "https://trusted.example.com.attacker.test/photo",
      "https://child.trusted.example.com/photo",
      "https://trusted.example.com@attacker.test/photo",
    ])("does not mistake %s for an exact trusted host", async (url) => {
      const result = await runPolicy(supabase, { ...tierContext, image_url: url });
      expect(result.decision).toBe("block");
      expect(result.rule_hits).toContain("pii_strict_untrusted_image_host");
    });

    it.each(["image_url", "video_url"] as const)("blocks malformed %s", async (field) => {
      const result = await runPolicy(supabase, { ...tierContext, [field]: "not a URL" });
      expect(result.decision).toBe("block");
      expect(result.rule_hits).toContain("pii_strict_invalid_image_url");
    });

    it("blocks an untrusted video even when the image host is trusted", async () => {
      const result = await runPolicy(supabase, {
        ...tierContext,
        image_url: "https://trusted.example.com/photo",
        video_url: "https://untrusted.example.net/video",
      });
      expect(result.decision).toBe("block");
      expect(result.rule_hits).toContain("pii_strict_untrusted_image_host");
    });

    it("preserves allow or degrade for exact trusted image and video hosts", async () => {
      const result = await runPolicy(supabase, {
        ...tierContext,
        image_url: "https://TRUSTED.EXAMPLE.COM/photo",
        video_url: "https://cdn.example.com/video",
      });
      expect(result.decision).toBe(safeDecision);
      expect(result.rule_hits).not.toContain("pii_strict_untrusted_image_host");
    });

    it("keeps a signed URL on an allowed host usable", async () => {
      const syntheticJwt = [
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
        "eyJzdWIiOiIxMjM0NTY3ODkwIn0",
        "abcDEFghiJKLmnoPQRstuVWXyz0123456789",
      ].join(".");
      const result = await runPolicy(supabase, {
        ...tierContext,
        image_url: `https://trusted.example.com/photo?token=${syntheticJwt}`,
      });
      expect(result.decision).toBe(safeDecision);
      expect(result.rule_hits).not.toContain("secret_detected");
    });

    it.each(["", " , "])("preserves the documented opt-in host restriction for config %j", async (hosts) => {
      vi.stubEnv("AI_TRUSTED_IMAGE_HOSTS", hosts);
      const result = await runPolicy(supabase, {
        ...tierContext, image_url: "https://untrusted.example.net/photo",
      });
      expect(result.decision).toBe(safeDecision);
    });
  });
});

it.each(["off", "detect"] as const)("does not enforce hosts in non-enforcing mode %s", async (mode) => {
  vi.mocked(getPrivacySettings).mockResolvedValue({ ...enforcingSettings, pii_mode: mode });
  const result = await runPolicy(supabase, {
    ...context, image_url: "https://untrusted.example.net/photo",
  });
  expect(result.decision).toBe("allow");
  expect(result.rule_hits).not.toContain("pii_strict_untrusted_image_host");
});

it("keeps the existing secret gate active for an enforcing tenant", async () => {
  const result = await runPolicy(supabase, {
    ...context,
    image_url: "https://trusted.example.com/photo",
    user_message: ["sk", "abcdefghijklmnopqrstuvwxyz012345"].join("-"),
  });
  expect(result.decision).toBe("block");
  expect(result.rule_hits).toContain("secret_detected");
});

it("keeps the existing retention gate active for an enforcing tenant", async () => {
  vi.stubEnv("AI_INFERENCE_RETENTION_MODE", "blocked");
  const result = await runPolicy(supabase, {
    ...context, image_url: "https://trusted.example.com/photo",
  });
  expect(result.decision).toBe("block");
  expect(result.rule_hits).toContain("retention_undeclared_or_blocked");
});
