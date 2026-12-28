import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SANDBOX_POLICY_VERSION,
  evaluateSandboxPolicy,
  parseSandboxPolicy,
  parseSandboxRequest,
  type SandboxPolicy,
  type SandboxRequest,
} from "./sandbox-policy.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/sandbox_policy.isolated-worktree.json");

function loadFixture(): { policy: SandboxPolicy; request: SandboxRequest } {
  const raw = JSON.parse(readFileSync(fixturePath, "utf8")) as { policy: unknown; request: unknown };
  const policy = parseSandboxPolicy(raw.policy);
  const request = parseSandboxRequest(raw.request);
  if ("error" in policy) throw new Error(policy.error);
  if ("error" in request) throw new Error(request.error);
  return { policy: policy.policy, request: request.request };
}

function valid(overrides: {
  policy?: Partial<SandboxPolicy>;
  request?: Partial<SandboxRequest>;
} = {}): { policy: SandboxPolicy; request: SandboxRequest } {
  const fixture = loadFixture();
  return {
    policy: { ...fixture.policy, ...overrides.policy },
    request: { ...fixture.request, ...overrides.request },
  };
}

describe("ROMA-SANDBOX-002 project sandbox policy (advisory)", () => {
  it("parses the isolated worktree fixture and accepts a write without executing", () => {
    const { policy, request } = loadFixture();
    expect(policy.schema_version).toBe(SANDBOX_POLICY_VERSION);
    expect(request.operation).toBe("write");
    const verdict = evaluateSandboxPolicy(policy, request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("fails closed when policy fields, sandbox, or required controls are missing", () => {
    expect("error" in parseSandboxPolicy({})).toBe(true);
    expect("error" in parseSandboxPolicy({ ...loadFixture().policy, secret_values: ["nope"] })).toBe(true);
    const unavailable = valid({ policy: { sandbox_available: false } });
    expect(evaluateSandboxPolicy(unavailable.policy, unavailable.request).decision).toBe("DO_NOT_EXECUTE");
    const unsupported = valid({ policy: { supported_controls: ["fs", "network"] } });
    expect(evaluateSandboxPolicy(unsupported.policy, unsupported.request).decision).toBe("DO_NOT_EXECUTE");
    const optional = valid({ policy: { advisory_isolation_optional: true } });
    const optionalVerdict = evaluateSandboxPolicy(optional.policy, optional.request);
    expect(optionalVerdict.decision).toBe("DO_NOT_EXECUTE");
    expect(optionalVerdict.execute).toBe(false);
  });

  it("denies path traversal, prefix confusion, and writes outside canonical roots", () => {
    const traversal = valid({
      request: {
        requested_path: "/workspace/task-1/../etc/passwd",
        resolved_path: "/workspace/task-1/../etc/passwd",
      },
    });
    expect(evaluateSandboxPolicy(traversal.policy, traversal.request).decision).toBe("DENY");
    const prefix = valid({
      request: {
        requested_path: "/workspace/task-1-evil/src/index.ts",
        resolved_path: "/workspace/task-1-evil/src/index.ts",
      },
    });
    expect(evaluateSandboxPolicy(prefix.policy, prefix.request).reasons.join(" ")).toMatch(/outside/i);
  });

  it("denies symlink escape and gives deny roots priority over write roots", () => {
    const symlink = valid({
      request: {
        is_symlink: true,
        requested_path: "/workspace/task-1/link",
        resolved_path: "/Users/alex/.ssh/id_ed25519",
      },
    });
    expect(evaluateSandboxPolicy(symlink.policy, symlink.request).decision).toBe("DENY");
    const denied = valid({
      request: {
        requested_path: "/workspace/task-1/secrets/token.txt",
        resolved_path: "/workspace/task-1/secrets/token.txt",
      },
    });
    expect(evaluateSandboxPolicy(denied.policy, denied.request).reasons.join(" ")).toMatch(/deny root/i);
  });

  it("denies home, SSH agent, process env, and Docker socket mounts", () => {
    for (const key of ["mount_home", "mount_ssh_agent", "mount_process_env", "mount_docker_socket"] as const) {
      const next = valid({ policy: { [key]: true } });
      expect(evaluateSandboxPolicy(next.policy, next.request).decision).toBe("DENY");
    }
  });

  it("denies localhost, LAN, metadata, production, redirect, and DNS bypass", () => {
    const cases: Array<Partial<SandboxRequest>> = [
      { operation: "network", network_class: "localhost", host: "127.0.0.1" },
      { operation: "network", network_class: "lan", host: "10.0.0.8" },
      { operation: "network", network_class: "metadata", host: "169.254.169.254" },
      { operation: "network", network_class: "production", host: "aistroyka.ai" },
      { operation: "network", network_class: "test_endpoint", host: "tests.example.invalid", redirect: true },
      { operation: "network", network_class: "test_endpoint", host: "tests.example.invalid", dns_rebinding: true },
      { operation: "network", network_class: "internet", host: "example.com" },
    ];
    for (const request of cases) {
      const next = valid({ request });
      expect(evaluateSandboxPolicy(next.policy, next.request).decision).toBe("DENY");
      expect(evaluateSandboxPolicy(next.policy, next.request).execute).toBe(false);
    }
  });

  it("allows a declared test endpoint only as advisory", () => {
    const next = valid({ request: { operation: "network" } });
    const verdict = evaluateSandboxPolicy(next.policy, next.request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
  });

  it("denies credential values, unapproved refs, and production credential presence", () => {
    const value = valid({
      request: { operation: "credential", credential_value_present: true },
    });
    expect(evaluateSandboxPolicy(value.policy, value.request).decision).toBe("DENY");
    const unknownRef = valid({
      request: { operation: "credential", credential_ref: "ref:unknown" },
    });
    expect(evaluateSandboxPolicy(unknownRef.policy, unknownRef.request).decision).toBe("DENY");
    const production = valid({ policy: { production_credentials_present: true } });
    expect(evaluateSandboxPolicy(production.policy, production.request).decision).toBe("DENY");
  });

  it("denies subprocess inheritance and escape", () => {
    const inherited = valid({
      request: { operation: "spawn", inherited_env: true },
    });
    expect(evaluateSandboxPolicy(inherited.policy, inherited.request).decision).toBe("DENY");
    const escape = valid({
      request: { operation: "spawn", subprocess_escape: true },
    });
    expect(evaluateSandboxPolicy(escape.policy, escape.request).decision).toBe("DENY");
  });

  it("blocks incomplete teardown and rejects task widening of policy", () => {
    const teardown = valid({
      request: { operation: "teardown", teardown_complete: false },
    });
    expect(evaluateSandboxPolicy(teardown.policy, teardown.request).decision).toBe("BLOCKED");
    const widen = valid({
      request: { requested_write_roots: ["/workspace/task-1", "/Users/alex"] },
    });
    expect(evaluateSandboxPolicy(widen.policy, widen.request).decision).toBe("DENY");
  });

  it("denies production environment, digest mismatch, and unrestricted fallback", () => {
    const production = valid({
      policy: { environment: "production" },
      request: { environment: "production" },
    });
    expect(evaluateSandboxPolicy(production.policy, production.request).decision).toBe("DENY");
    const digest = valid({ request: { policy_digest: "sha256:other" } });
    expect(evaluateSandboxPolicy(digest.policy, digest.request).decision).toBe("DENY");
    const fallback = valid({ policy: { fallback_unrestricted: true } });
    expect(evaluateSandboxPolicy(fallback.policy, fallback.request).decision).toBe("DO_NOT_EXECUTE");
  });
});
