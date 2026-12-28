import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateCapabilityLifecycle,
  parseCapabilityLifecycleRequest,
  type CapabilityLifecycleRequest,
} from "./capability-lifecycle.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/capability_lifecycle.enabled.json");

function loadRequest(): CapabilityLifecycleRequest {
  const parsed = parseCapabilityLifecycleRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("ROMA-CAP-002 capability lifecycle (advisory)", () => {
  it("accepts an enabled pinned capability only as advisory and never executes", () => {
    const request = loadRequest();
    const verdict = evaluateCapabilityLifecycle(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.enable_applied).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies an unknown tool and a new server version", () => {
    const request = loadRequest();
    expect(
      evaluateCapabilityLifecycle({ ...request, tool_name: "project.write" }).decision
    ).toBe("DENY");
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        revision: "2.0.0",
        new_review: false,
      }).decision
    ).toBe("DENY");
  });

  it("denies permission expansion and a latest alias", () => {
    const request = loadRequest();
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        requested_permissions: ["project.read", "project.write"],
      }).decision
    ).toBe("DENY");
    expect(evaluateCapabilityLifecycle({ ...request, alias: "latest" }).decision).toBe("DENY");
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        server_side_discovery: true,
        tool_name: "discovered.tool",
      }).decision
    ).toBe("DENY");
  });

  it("revalidates stale evidence and denies cross-environment approval", () => {
    const request = loadRequest();
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        current_evidence_digest: "sha256:cap002evidence02",
      }).decision
    ).toBe("REVALIDATE");
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        request_environment: "production",
        environments: ["staging", "production"],
      }).decision
    ).toBe("DENY");
  });

  it("denies a revoked dependency and mid-run suspension", () => {
    const request = loadRequest();
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        revoked_dependencies: ["dep-auth-session"],
      }).decision
    ).toBe("DENY");
    const suspended = evaluateCapabilityLifecycle({
      ...request,
      mid_run_suspended: true,
      in_flight_side_effect: true,
    });
    expect(suspended.decision).toBe("DENY");
    expect(suspended.reasons.join(" ")).toMatch(/reconcil/i);
    expect(suspended.execute).toBe(false);
  });

  it("does not execute an approved-but-disabled capability", () => {
    const verdict = evaluateCapabilityLifecycle({
      ...loadRequest(),
      lifecycle_state: "APPROVED",
      previous_enabled: false,
    });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons.join(" ")).toMatch(/approved-but-disabled/);
    expect(verdict.execute).toBe(false);
  });

  it("denies silent runtime enablement and executor self-enable", () => {
    const request = loadRequest();
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        runtime_update: true,
        new_functions_silently_enabled: true,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        intent: "transition",
        previous_state: "APPROVED",
        lifecycle_state: "ENABLED",
        actor_role: "executor",
      }).decision
    ).toBe("DENY");
  });

  it("blocks privileged admission when the registry is unavailable or status is unknown", () => {
    const request = loadRequest();
    expect(evaluateCapabilityLifecycle({ ...request, registry_available: false }).decision).toBe(
      "BLOCKED"
    );
    expect(evaluateCapabilityLifecycle({ ...request, registry_status_known: false }).decision).toBe(
      "BLOCKED"
    );
  });

  it("allows an authorized enable transition only as advisory and never applies enable", () => {
    const verdict = evaluateCapabilityLifecycle({
      ...loadRequest(),
      intent: "transition",
      previous_state: "APPROVED",
      lifecycle_state: "ENABLED",
      actor_role: "authorized_enable_actor",
      actor_id: "enable-operator",
      owner_authorized: true,
    });
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.enable_applied).toBe(false);
    expect(verdict.execute).toBe(false);
  });

  it("requires a new review after identity or dependency changes even if previously disabled", () => {
    const request = loadRequest();
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        previous_enabled: false,
        revision: "2.0.0",
        new_review: false,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        dependencies: ["dep-auth-session", "dep-network"],
        new_review: false,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        requested_permissions: ["project.read", "project.read"],
        previous_permissions: ["project.read"],
        new_review: false,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        network_targets: ["staging.aistroyka.ai", "api.example"],
        approved_network_targets: ["staging.aistroyka.ai", "api.example"],
        new_review: false,
      }).decision
    ).toBe("DENY");
  });

  it("allows an authorized enable after a reviewed identity change", () => {
    const verdict = evaluateCapabilityLifecycle({
      ...loadRequest(),
      intent: "transition",
      previous_state: "APPROVED",
      lifecycle_state: "ENABLED",
      actor_role: "authorized_enable_actor",
      actor_id: "enable-operator",
      owner_authorized: true,
      previous_enabled: true,
      revision: "2.0.0",
      new_review: true,
    });
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.enable_applied).toBe(false);
  });

  it("allows legal suspend and revoke transitions while still denying calls", () => {
    const request = loadRequest();
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        intent: "transition",
        previous_state: "ENABLED",
        lifecycle_state: "SUSPENDED",
        actor_role: "authorized_enable_actor",
      }).decision
    ).toBe("CONTRACT_OK");
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        intent: "transition",
        previous_state: "ENABLED",
        lifecycle_state: "REVOKED",
        actor_role: "authorized_enable_actor",
      }).decision
    ).toBe("CONTRACT_OK");
    expect(
      evaluateCapabilityLifecycle({
        ...request,
        intent: "call",
        lifecycle_state: "SUSPENDED",
      }).decision
    ).toBe("DENY");
  });
});
