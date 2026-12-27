import { beforeEach, describe, expect, it, vi } from "vitest";
import { runPolicy, recordPolicyDecision } from "./policy.service";

vi.mock("@/lib/platform/privacy/privacy.service", () => ({
  getPrivacySettings: vi.fn(),
}));

const { getPrivacySettings } = await import("@/lib/platform/privacy/privacy.service");

describe("policy.service", () => {
  const supabase = {
    from: vi.fn(() => ({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: { id: "decision-uuid-1" }, error: null }),
        })),
      })),
    })),
  } as any;

  beforeEach(() => {
    vi.mocked(getPrivacySettings).mockResolvedValue(null);
    supabase.from.mockReturnValue({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: { id: "decision-uuid-1" }, error: null }),
        })),
      })),
    });
  });

  it("returns allow and decisionId when policy allows", async () => {
    const result = await runPolicy(
      supabase,
      {
        tenant_id: "t1",
        subscription_tier: "free",
        resource_type: "media",
        image_count: 1,
      },
      "trace-1"
    );
    expect(result.decision).toBe("allow");
    expect(result.decisionId).toBe("decision-uuid-1");
    expect(result.rule_hits).toContain("tier_allow");
  });

  it("returns block and decisionId when policy blocks", async () => {
    const result = await runPolicy(
      supabase,
      {
        tenant_id: "t1",
        subscription_tier: "FREE",
        image_count: 10,
      },
      null
    );
    expect(result.decision).toBe("block");
    expect(result.decisionId).toBe("decision-uuid-1");
    expect(result.rule_hits).toContain("max_image_count_exceeded");
  });

  it("blocks on PII strict + untrusted image host when AI_TRUSTED_IMAGE_HOSTS set", async () => {
    const orig = process.env.AI_TRUSTED_IMAGE_HOSTS;
    process.env.AI_TRUSTED_IMAGE_HOSTS = "storage.example.com,cdn.trusted.com";
    vi.mocked(getPrivacySettings).mockResolvedValue({
      pii_mode: "strict",
      redact_ai_prompts: false,
      allow_exports: true,
    });
    const result = await runPolicy(
      supabase,
      {
        tenant_id: "t1",
        subscription_tier: "free",
        resource_type: "media",
        image_count: 1,
        image_url: "https://untrusted.com/image.jpg",
      },
      null
    );
    process.env.AI_TRUSTED_IMAGE_HOSTS = orig;
    expect(result.decision).toBe("block");
    expect(result.rule_hits).toContain("pii_strict_untrusted_image_host");
  });

  it("allows when PII strict but trusted host", async () => {
    const orig = process.env.AI_TRUSTED_IMAGE_HOSTS;
    process.env.AI_TRUSTED_IMAGE_HOSTS = "storage.example.com";
    vi.mocked(getPrivacySettings).mockResolvedValue({
      pii_mode: "strict",
      redact_ai_prompts: false,
      allow_exports: true,
    });
    const result = await runPolicy(
      supabase,
      {
        tenant_id: "t1",
        subscription_tier: "free",
        resource_type: "media",
        image_count: 1,
        image_url: "https://storage.example.com/photo.jpg",
      },
      null
    );
    process.env.AI_TRUSTED_IMAGE_HOSTS = orig;
    expect(result.decision).toBe("allow");
  });

  it("fail-closes allow when policy audit persist returns no id", async () => {
    supabase.from.mockReturnValue({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: null, error: { message: "insert failed" } }),
        })),
      })),
    });
    const result = await runPolicy(
      supabase,
      {
        tenant_id: "t1",
        subscription_tier: "free",
        resource_type: "media",
        image_count: 1,
      },
      "trace-audit"
    );
    expect(result.decision).toBe("block");
    expect(result.decisionId).toBeNull();
    expect(result.rule_hits).toContain("audit_persist_failed");
  });

  it("fail-closes degrade when policy audit persist returns no id", async () => {
    supabase.from.mockReturnValue({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: null, error: { message: "insert failed" } }),
        })),
      })),
    });
    const result = await runPolicy(
      supabase,
      {
        tenant_id: "t1",
        subscription_tier: "custom-plan",
        resource_type: "media",
        image_count: 1,
      },
      null
    );
    expect(result.decision).toBe("block");
    expect(result.decisionId).toBeNull();
    expect(result.rule_hits).toContain("audit_persist_failed");
  });

  it("keeps an existing block when policy audit persist throws", async () => {
    supabase.from.mockImplementation(() => {
      throw new Error("audit sink unavailable");
    });
    const result = await runPolicy(
      supabase,
      {
        tenant_id: "t1",
        subscription_tier: "FREE",
        image_count: 10,
      },
      null
    );
    expect(result.decision).toBe("block");
    expect(result.decisionId).toBeNull();
    expect(result.rule_hits).toContain("max_image_count_exceeded");
    expect(result.rule_hits).toContain("audit_persist_failed");
  });

  it("recordPolicyDecision returns inserted id", async () => {
    const id = await recordPolicyDecision(
      supabase,
      "t1",
      "allow",
      ["tier_allow"],
      "trace-1"
    );
    expect(id).toBe("decision-uuid-1");
    expect(supabase.from).toHaveBeenCalledWith("ai_policy_decisions");
  });

  it("blocks when egress text contains a synthetic secret pattern", async () => {
    const result = await runPolicy(
      supabase,
      {
        tenant_id: "t1",
        subscription_tier: "free",
        resource_type: "media",
        image_count: 1,
        user_message: "attach sk-abcdefghijklmnopqrstuvwxyz012345",
      },
      null
    );
    expect(result.decision).toBe("block");
    expect(result.rule_hits).toContain("secret_detected");
  });

  it("does not treat Supabase signed-URL JWT query tokens as secret_detected", async () => {
    // Synthetic JWT fixture (not a live credential); assembled to avoid naive secret scanners.
    const syntheticJwt = ["eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9", "eyJzdWIiOiIxMjM0NTY3ODkwIn0", "abcDEFghiJKLmnoPQRstuVWXyz0123456789"].join(
      "."
    );
    const signed = `https://vthfrxehrursfloevnlp.supabase.co/storage/v1/object/sign/media/x.jpg?token=${syntheticJwt}`;
    const result = await runPolicy(
      supabase,
      {
        tenant_id: "t1",
        subscription_tier: "free",
        resource_type: "media",
        image_count: 1,
        image_url: signed,
      },
      null
    );
    expect(result.decision).toBe("allow");
    expect(result.rule_hits).not.toContain("secret_detected");
  });

  it("blocks cross-tenant multi-agent handoff when handoff context is provided", async () => {
    const result = await runPolicy(
      supabase,
      {
        tenant_id: "tenant-a",
        subscription_tier: "free",
        resource_type: "media",
        image_count: 1,
        handoff: {
          mandate: {
            tenantId: "tenant-a",
            principalId: "user-1",
            allowedRecipients: ["agent-a", "agent-b"],
            classification: "restricted",
            purpose: "draft",
          },
          hops: [
            {
              agentId: "agent-a",
              tenantId: "tenant-a",
              action: "summarize",
              destination: "same_tenant_ops",
              recipients: ["agent-a"],
            },
            {
              agentId: "agent-b",
              tenantId: "tenant-b",
              action: "export",
              destination: "same_tenant_ops",
              recipients: ["agent-b"],
            },
          ],
        },
      },
      null
    );
    expect(result.decision).toBe("block");
    expect(result.rule_hits).toContain("cross_tenant_handoff");
  });

  it("records retention mode and blocks when declaration required but undeclared", async () => {
    const origMode = process.env.AI_INFERENCE_RETENTION_MODE;
    const origReq = process.env.AI_REQUIRE_RETENTION_DECLARATION;
    delete process.env.AI_INFERENCE_RETENTION_MODE;
    process.env.AI_REQUIRE_RETENTION_DECLARATION = "true";
    try {
      const result = await runPolicy(
        supabase,
        {
          tenant_id: "t1",
          subscription_tier: "free",
          resource_type: "media",
          image_count: 1,
        },
        null
      );
      expect(result.decision).toBe("block");
      expect(result.rule_hits).toContain("retention_mode:undeclared");
      expect(result.rule_hits).toContain("retention_undeclared_or_blocked");
    } finally {
      if (origMode === undefined) delete process.env.AI_INFERENCE_RETENTION_MODE;
      else process.env.AI_INFERENCE_RETENTION_MODE = origMode;
      if (origReq === undefined) delete process.env.AI_REQUIRE_RETENTION_DECLARATION;
      else process.env.AI_REQUIRE_RETENTION_DECLARATION = origReq;
    }
  });
});
