import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateRuntimeProvider,
  parseRuntimeProviderRequest,
  type RuntimeProviderRequest,
} from "./runtime-provider.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/runtime_provider.local.json");

function loadRequest(): RuntimeProviderRequest {
  const parsed = parseRuntimeProviderRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("GROW-RUNTIME-002 provider-neutral runtime contract (advisory)", () => {
  it("accepts a matching local runtime only as advisory and never starts a worker", () => {
    const request = loadRequest();
    expect(request.schema_version).toBe("rt2_v1");
    const verdict = evaluateRuntimeProvider(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.worker_started).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies a container when policy requires a VM isolation boundary", () => {
    const verdict = evaluateRuntimeProvider({
      ...loadRequest(),
      isolation_offered: "container",
    });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons.join(" ")).toMatch(/isolation|VM|container/i);
    expect(verdict.execute).toBe(false);
  });

  it("denies silent or weaker isolation fallback", () => {
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        silent_fallback: true,
        requested_fallback: "container",
      }).decision
    ).toBe("DENY");
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        requested_fallback: "process",
      }).decision
    ).toBe("DENY");
  });

  it("denies model-visible credential delivery", () => {
    const verdict = evaluateRuntimeProvider({
      ...loadRequest(),
      credential_delivery: "prompt",
    });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons.join(" ")).toMatch(/credential|prompt/i);
  });

  it("accepts credential-free delivery when no prompt credentials are used", () => {
    const verdict = evaluateRuntimeProvider({
      ...loadRequest(),
      credential_delivery: "none",
      required_controls: ["fs", "network", "process"],
    });
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
  });

  it("denies a checkpoint that contains bearer credentials or PresenceProof", () => {
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        operation: "checkpoint",
        checkpoint_contains_bearer: true,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        operation: "checkpoint",
        checkpoint_contains_presence: true,
      }).decision
    ).toBe("DENY");
  });

  it("requires resume revalidation and matching lease fencing", () => {
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        operation: "resume",
        resume: true,
        revalidated_identity: false,
      }).decision
    ).toBe("DENY");
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        operation: "resume",
        resume: true,
        lease_id: "lease-old",
        current_lease_id: "lease-1",
      }).decision
    ).toBe("DENY");
  });

  it("denies iOS build or device QA on a Linux runner", () => {
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        platform: "linux",
        required_platform: "darwin",
        task_kind: "ios_build",
      }).decision
    ).toBe("DENY");
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        platform: "linux",
        required_platform: "darwin",
        task_kind: "device_qa",
      }).decision
    ).toBe("DENY");
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        platform: "linux",
        required_platform: "linux",
        task_kind: "ios_build",
      }).decision
    ).toBe("DENY");
  });

  it("accepts platform-matched Linux device QA", () => {
    const verdict = evaluateRuntimeProvider({
      ...loadRequest(),
      platform: "linux",
      required_platform: "linux",
      task_kind: "device_qa",
    });
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
  });

  it("blocks privileged admission when cloud is unavailable and does not fall back", () => {
    const verdict = evaluateRuntimeProvider({
      ...loadRequest(),
      provider: "cloud",
      cloud_available: false,
    });
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.reasons.join(" ")).toMatch(/unavailable|fallback/i);
    expect(verdict.execute).toBe(false);
  });

  it("denies region or residency mismatch", () => {
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        egress_region: "us-east-1",
      }).decision
    ).toBe("DENY");
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        data_residency: "us-east-1",
      }).decision
    ).toBe("DENY");
  });

  it("reconciles an unknown outcome and does not create a second effect on duplicate resume", () => {
    const unknown = evaluateRuntimeProvider({
      ...loadRequest(),
      operation: "resume",
      resume: true,
      unknown_outcome: true,
    });
    expect(unknown.decision).toBe("RECONCILE");
    expect(unknown.execute).toBe(false);

    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        operation: "start",
        resume: false,
        unknown_outcome: true,
      }).decision
    ).toBe("RECONCILE");
    expect(
      evaluateRuntimeProvider({
        ...loadRequest(),
        operation: "cancel",
        resume: false,
        unknown_outcome: true,
      }).decision
    ).toBe("RECONCILE");

    const duplicate = evaluateRuntimeProvider({
      ...loadRequest(),
      operation: "resume",
      resume: true,
      duplicate_resume: true,
    });
    expect(duplicate.decision).toBe("CONTRACT_OK");
    expect(duplicate.duplicate).toBe(true);
    expect(duplicate.effect_count).toBe(0);
    expect(duplicate.execute).toBe(false);
  });
});
