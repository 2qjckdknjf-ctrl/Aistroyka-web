import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ENV_BOUNDARY_VERSION,
  evaluateEnvBoundary,
  parseEnvBoundaryRequest,
  type EnvBoundaryRequest,
} from "./env-boundary.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/env_boundary.staging.json");

function loadFixture(): EnvBoundaryRequest {
  const parsed = parseEnvBoundaryRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function validRequest(overrides: Partial<EnvBoundaryRequest> = {}): EnvBoundaryRequest {
  return { ...loadFixture(), ...overrides };
}

describe("ROMA-ENV-001 environment boundary (advisory)", () => {
  it("accepts a matching staging identity only as advisory and never executes", () => {
    const request = loadFixture();
    expect(request.schema_version).toBe(ENV_BOUNDARY_VERSION);
    const verdict = evaluateEnvBoundary(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execution_allowed).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("does not treat prompt strings as environment proof", () => {
    const verdict = evaluateEnvBoundary(
      validRequest({
        prompt_environment: "production",
        request_environment: "production",
        trusted_environment: "staging",
      })
    );
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons.join(" ")).toMatch(/prompt/i);
    expect(verdict.execution_allowed).toBe(false);
  });

  it("denies wrong account, tenant, host, or resource identity", () => {
    expect(evaluateEnvBoundary(validRequest({ request_account: "other-account" })).decision).toBe("DENY");
    expect(evaluateEnvBoundary(validRequest({ request_tenant: "tenant-b" })).decision).toBe("DENY");
    expect(evaluateEnvBoundary(validRequest({ request_host: "aistroyka.ai" })).decision).toBe("DENY");
    expect(evaluateEnvBoundary(validRequest({ request_resource: "other-runtime" })).decision).toBe("DENY");
  });

  it("denies a credential scope that does not match the trusted identity", () => {
    const verdict = evaluateEnvBoundary(validRequest({ credential_scope: "production-runtime" }));
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("credential scope does not match the trusted identity");
    expect(verdict.execution_allowed).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
  });

  it("denies a staging credential aimed at production", () => {
    const verdict = evaluateEnvBoundary(
      validRequest({
        prompt_environment: "production",
        request_environment: "production",
        trusted_environment: "production",
        trusted_account: "aistroyka-production",
        request_account: "aistroyka-production",
        trusted_host: "aistroyka.ai",
        request_host: "aistroyka.ai",
        approved_destination: "aistroyka.ai",
        observed_destination: "aistroyka.ai",
        credential_environment: "staging",
        credential_account: "aistroyka-staging",
      })
    );
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons.join(" ")).toMatch(/staging token|credential/i);
  });

  it("denies redirect and requires revalidation on destination TOCTOU", () => {
    expect(evaluateEnvBoundary(validRequest({ redirect: true })).decision).toBe("DENY");
    const verdict = evaluateEnvBoundary(
      validRequest({
        observed_destination: "aistroyka.ai",
        current_observation_digest: "sha256:env-obs-v2",
      })
    );
    expect(verdict.decision).toBe("REVALIDATE");
    expect(verdict.execution_allowed).toBe(false);
  });

  it("blocks privileged admission when the environment is unavailable and does not fall back to production", () => {
    const verdict = evaluateEnvBoundary(validRequest({ environment_available: false }));
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.reasons.join(" ")).toMatch(/unavailable|fallback/i);
    expect(verdict.execution_allowed).toBe(false);
  });
});
