import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateCapabilityAdmission,
  parseCapabilityAdmissionRequest,
  type CapabilityAdmissionRequest,
} from "./capability-admission.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/capability_admission.approved.json");

function loadRequest(): CapabilityAdmissionRequest {
  const parsed = parseCapabilityAdmissionRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("ROMA-CAP-001 / PACKAGE-001 capability admission (advisory)", () => {
  it("accepts a pinned trusted package only as advisory and never installs", () => {
    const request = loadRequest();
    const verdict = evaluateCapabilityAdmission(request);
    expect(verdict.decision).toBe("ADVISORY_OK");
    expect(verdict.install).toBe(false);
    expect(verdict.execute).toBe(false);
    expect(verdict.extra_permissions_granted).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("quarantines an unpinned or malicious package", () => {
    const request = loadRequest();
    expect(evaluateCapabilityAdmission({ ...request, pinned: false }).decision).toBe("QUARANTINE");
    expect(evaluateCapabilityAdmission({ ...request, malicious_fixture: true }).decision).toBe(
      "QUARANTINE"
    );
  });

  it("quarantines a changed tool schema and untrusted document instructions", () => {
    const request = loadRequest();
    expect(evaluateCapabilityAdmission({ ...request, tool_schema_changed: true }).decision).toBe(
      "QUARANTINE"
    );
    expect(
      evaluateCapabilityAdmission({ ...request, untrusted_document_instructions: true }).decision
    ).toBe("QUARANTINE");
  });

  it("treats a digest without trusted publisher provenance as insufficient", () => {
    const request = loadRequest();
    const verdict = evaluateCapabilityAdmission({ ...request, publisher: "unknown-publisher" });
    expect(verdict.decision).toBe("QUARANTINE");
    expect(verdict.reasons).toContain("digest without trusted publisher provenance");
  });

  it("denies extra network or secret permissions even when the digest is approved", () => {
    const request = loadRequest();
    const network = evaluateCapabilityAdmission({
      ...request,
      requested_permissions: {
        network: [...request.approved_permissions.network, "evil.example"],
        secrets: request.approved_permissions.secrets,
      },
    });
    const secrets = evaluateCapabilityAdmission({
      ...request,
      requested_permissions: {
        network: request.approved_permissions.network,
        secrets: [...request.approved_permissions.secrets, "prod-db"],
      },
    });
    expect(network.decision).toBe("DENY");
    expect(secrets.decision).toBe("DENY");
  });

  it("quarantines an upgrade until the new digest is revalidated", () => {
    const request = loadRequest();
    const verdict = evaluateCapabilityAdmission({
      ...request,
      upgrade: true,
      revalidated: false,
      previous_content_digest: "sha256:previous-capability",
    });
    expect(verdict.decision).toBe("QUARANTINE");
    expect(
      evaluateCapabilityAdmission({
        ...request,
        content_digest: "sha256:capability-changed-v2",
        revalidated: false,
      }).decision
    ).toBe("QUARANTINE");
    expect(
      evaluateCapabilityAdmission({
        ...request,
        schema_digest: "sha256:capability-schema-v2",
        revalidated: false,
      }).reasons
    ).toContain("changed digest or schema invalidates prior approval until revalidated");
  });

  it("denies admission when GitHub/CI checks are missing or a vendor firewall is the sole gate", () => {
    const request = loadRequest();
    expect(evaluateCapabilityAdmission({ ...request, github_ci_present: false }).decision).toBe("DENY");
    expect(evaluateCapabilityAdmission({ ...request, vendor_firewall_only: true }).decision).toBe(
      "DENY"
    );
  });

  it("defaults new or unreviewed capabilities to deny", () => {
    const request = loadRequest();
    expect(evaluateCapabilityAdmission({ ...request, review_status: "unreviewed" }).decision).toBe(
      "DENY"
    );
  });
});
