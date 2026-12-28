import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DESIGN_MANIFEST_VERSION,
  evaluateDesignManifest,
  parseDesignManifestRequest,
  type DesignManifestRequest,
} from "./design-manifest.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/design_manifest.aistroyka.json");

function loadFixture(): DesignManifestRequest {
  const parsed = parseDesignManifestRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<DesignManifestRequest> = {}): DesignManifestRequest {
  return { ...loadFixture(), ...overrides };
}

describe("GROW-DESIGN-010 design-system manifest (advisory)", () => {
  it("accepts reuse of approved AISTROYKA components and tokens without execution authority", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(DESIGN_MANIFEST_VERSION);
    expect(parsed.approved.tokens).toContain("--aistroyka-accent");
    const verdict = evaluateDesignManifest(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies unknown or duplicate components", () => {
    expect(evaluateDesignManifest(request({ requested_components: ["Button", "InventedWidget"] })).reasons).toContain(
      "unknown component is not allowed"
    );
    expect(evaluateDesignManifest(request({ requested_components: ["Button", "Button"] })).reasons).toContain(
      "duplicate component is not allowed"
    );
  });

  it("denies arbitrary tokens, ad-hoc styles, and unknown navigation", () => {
    expect(evaluateDesignManifest(request({ requested_tokens: ["#123456"] })).reasons).toContain(
      "arbitrary token or ad-hoc style is not allowed"
    );
    expect(evaluateDesignManifest(request({ ad_hoc_style: true })).decision).toBe("DENY");
    expect(
      evaluateDesignManifest(
        request({
          ad_hoc_style: true,
          exception_requested: true,
          exception_authorized: true,
        })
      ).decision
    ).toBe("CONTRACT_OK");
    expect(evaluateDesignManifest(request({ requested_navigation: ["new-drawer"] })).reasons).toContain(
      "unknown navigation pattern is not allowed"
    );
  });

  it("accepts files inside approved design repo directories", () => {
    expect(
      evaluateDesignManifest(request({ requested_repo_paths: ["apps/web/components/ui/Button.tsx"] })).decision
    ).toBe("CONTRACT_OK");
    expect(
      evaluateDesignManifest(request({ requested_repo_paths: ["apps/web/lib/design/spacing.ts"] })).decision
    ).toBe("CONTRACT_OK");
    expect(evaluateDesignManifest(request({ requested_repo_paths: ["apps/web/lib/roma"] })).reasons).toContain(
      "path outside approved design repo scope"
    );
  });

  it("requires scoped design review for a new component, token change, or navigation primitive", () => {
    expect(evaluateDesignManifest(request({ new_component: true })).decision).toBe("DENY");
    expect(evaluateDesignManifest(request({ token_mutation: true })).decision).toBe("DENY");
    expect(evaluateDesignManifest(request({ new_navigation_primitive: true })).decision).toBe("DENY");
    const reviewed = evaluateDesignManifest(
      request({
        new_component: true,
        exception_requested: true,
        exception_authorized: true,
        exception_task_id: "TASK-DESIGN-010",
        exception_task_version: "dsm-2026-12-28",
      })
    );
    expect(reviewed.decision).toBe("CONTRACT_OK");
    expect(reviewed.merge_authorized).toBe(false);
  });

  it("denies unauthorized exceptions and exceptions bound to another task", () => {
    expect(
      evaluateDesignManifest(request({ exception_requested: true, exception_authorized: false })).reasons
    ).toContain("unauthorized design exception");
    expect(
      evaluateDesignManifest(
        request({
          new_component: true,
          exception_requested: true,
          exception_authorized: true,
          exception_task_id: "TASK-OTHER",
        })
      ).reasons
    ).toContain("design exception is not bound to this task");
    expect(
      evaluateDesignManifest(
        request({
          new_component: true,
          exception_requested: true,
          exception_authorized: true,
          exception_task_id: "TASK-DESIGN-010",
          exception_task_version: "dsm-old",
        })
      ).reasons
    ).toContain("design exception is not bound to this task version");
  });

  it("denies a claim that all older UI is already compliant", () => {
    const claimed = evaluateDesignManifest(request({ claim_legacy_ui_compliant: true }));
    expect(claimed.decision).toBe("DENY");
    expect(claimed.reasons).toContain("legacy UI is not declared compliant");
    expect(claimed.execute).toBe(false);
    expect(claimed.merge_authorized).toBe(false);
  });

  it("denies accessibility or localization regression and stale manifest version", () => {
    expect(
      evaluateDesignManifest(request({ requested_accessibility: ["focus-visible", "labelled-controls"] })).reasons
    ).toContain("accessibility regression");
    expect(evaluateDesignManifest(request({ requested_localization: ["en", "es", "it"] })).reasons).toContain(
      "localization regression"
    );
    expect(
      evaluateDesignManifest(
        request({
          requested_accessibility: ["focus-visible ", "touch-min-44", "labelled-controls"],
          requested_localization: ["en ", "ru", "es", "it"],
        })
      ).decision
    ).toBe("CONTRACT_OK");
    expect(evaluateDesignManifest(request({ requested_manifest_version: "dsm-old" })).decision).toBe("DENY");
  });
});
