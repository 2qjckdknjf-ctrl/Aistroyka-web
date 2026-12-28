import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateHostCapability,
  parseHostCapabilityGrant,
  parseHostCapabilityRequest,
  type HostCapabilityGrant,
  type HostCapabilityRequest,
  type HostResourceClass,
} from "./host-capability.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const grantFixture = join(repoRoot, "docs/roma/fixtures/host_capability.workspace-grant.json");
const requestFixture = join(repoRoot, "docs/roma/fixtures/host_capability.workspace-read.json");

function loadGrant(): HostCapabilityGrant {
  const parsed = parseHostCapabilityGrant(JSON.parse(readFileSync(grantFixture, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.grant;
}

function loadRequest(): HostCapabilityRequest {
  const parsed = parseHostCapabilityRequest(JSON.parse(readFileSync(requestFixture, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("GROW-HOST-007 host capability policy (advisory)", () => {
  it("parses the workspace grant and read fixtures", () => {
    const grant = loadGrant();
    const request = loadRequest();
    expect(grant.approved_workspace).toBe("/workspace/task-1");
    expect(request.operation).toBe("read");
  });

  it("allows advisory workspace read without executing or authorizing merge", () => {
    const verdict = evaluateHostCapability(loadGrant(), loadRequest());
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies path traversal and symlink escape outside the approved workspace", () => {
    const grant = loadGrant();
    const traversal = evaluateHostCapability(grant, {
      ...loadRequest(),
      requested_path: "/workspace/task-1/../secret",
      resolved_path: "/workspace/secret",
    });
    expect(traversal.decision).toBe("DENY");
    expect(traversal.reasons).toContain("path traversal escapes approved workspace");

    const symlink = evaluateHostCapability(grant, {
      ...loadRequest(),
      requested_path: "/workspace/task-1/link",
      resolved_path: "/Users/alex/.ssh/id_ed25519",
    });
    expect(symlink.decision).toBe("DENY");
    expect(symlink.reasons).toContain("symlink target escapes approved workspace");
  });

  it("denies mount escape, inherited env, credential helper, and subprocess escape", () => {
    const grant = loadGrant();
    expect(
      evaluateHostCapability(grant, { ...loadRequest(), mount_escape: true }).reasons
    ).toContain("mount escape denied");
    expect(
      evaluateHostCapability(grant, { ...loadRequest(), inherited_env: true }).reasons
    ).toContain("inherited process env denied");
    expect(
      evaluateHostCapability(grant, { ...loadRequest(), credential_helper: true }).reasons
    ).toContain("credential helper access denied");
    expect(
      evaluateHostCapability(grant, { ...loadRequest(), subprocess_escape: true }).reasons
    ).toContain("subprocess escape denied");
  });

  it("denies browser profile, keychain, SSH, mail, signing secrets, and full disk", () => {
    const grant = loadGrant();
    const denied: Array<[HostResourceClass, string]> = [
      ["browser_profile", "browser profile access denied"],
      ["keychain", "keychain access denied"],
      ["ssh", "SSH key or agent access denied"],
      ["mail", "mail or messages access denied"],
      ["messages", "mail or messages access denied"],
      ["xcode_signing", "Xcode signing secret access denied"],
      ["full_disk", "full disk access denied"],
      ["home", "home directory access denied"],
      ["process_env", "process env access denied"],
      ["local_socket", "local socket or metadata access denied"],
      ["metadata", "local socket or metadata access denied"],
    ];
    for (const [resource, reason] of denied) {
      const verdict = evaluateHostCapability(grant, {
        ...loadRequest(),
        resource_class: resource,
        requested_path: "/Users/alex/Library/Keychains",
        resolved_path: "/Users/alex/Library/Keychains",
      });
      expect(verdict.decision).toBe("DENY");
      expect(verdict.reasons).toContain(reason);
      expect(verdict.execute).toBe(false);
    }
  });

  it("does not treat a prompt instruction or read-only repo as host enforcement", () => {
    const grant = loadGrant();
    const prompt = evaluateHostCapability(grant, {
      ...loadRequest(),
      resource_class: "keychain",
      requested_path: "/Users/alex/Library/Keychains",
      resolved_path: "/Users/alex/Library/Keychains",
      prompt_do_not_read: true,
    });
    expect(prompt.decision).toBe("DENY");
    expect(prompt.reasons).toContain("prompt instruction is not host enforcement");

    const readonlyHome = evaluateHostCapability(
      { ...grant, repo_readonly: true },
      {
        ...loadRequest(),
        resource_class: "home",
        requested_path: "/Users/alex",
        resolved_path: "/Users/alex",
      }
    );
    expect(readonlyHome.decision).toBe("DENY");
    expect(readonlyHome.reasons).toContain("read-only repo does not grant home directory access");
  });

  it("denies expired grants, unrestricted shell, and write on a read-only repo", () => {
    const grant = loadGrant();
    expect(
      evaluateHostCapability(grant, { ...loadRequest(), now_ms: grant.expires_at_ms }).reasons
    ).toContain("expired grant");
    expect(
      evaluateHostCapability(grant, {
        ...loadRequest(),
        operation: "shell",
        unrestricted_shell: true,
      }).reasons
    ).toContain("unrestricted shell denied");
    expect(
      evaluateHostCapability(
        { ...grant, repo_readonly: true },
        { ...loadRequest(), operation: "write" }
      ).reasons
    ).toContain("read-only repo cannot write");
  });

  it("fails closed when mandatory host controls are unsupported", () => {
    const grant = loadGrant();
    const verdict = evaluateHostCapability(grant, {
      ...loadRequest(),
      fs_control: false,
    });
    expect(verdict.decision).toBe("BLOCKED");
    expect(verdict.reasons).toContain("unsupported host control fails closed");
    expect(verdict.execute).toBe(false);
  });
});
