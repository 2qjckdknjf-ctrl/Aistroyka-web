import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  computeAttestationSignature,
  evaluatePackageAttestation,
  parsePackageAttestation,
  type PackageAttestation,
  type PackageAttestationContext,
} from "./package-attestation.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/package_attestation.pinned.json");

function loadFixture(): PackageAttestation {
  const parsed = parsePackageAttestation(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.attestation;
}

function matchingContext(
  overrides: Partial<PackageAttestationContext> = {}
): PackageAttestationContext {
  return {
    expected_package_digest: "sha256:roma-package-002-fixture-package",
    approved_scope: "advisory-r1",
    trusted_signers: ["roma-package-002-fixture-signer"],
    now_ms: 1500,
    evidence_max_age_ms: 1000,
    ...overrides,
  };
}

describe("ROMA-PACKAGE-002 attestation (advisory)", () => {
  it("accepts the pinned fixture without authorizing execute or merge", () => {
    const verdict = evaluatePackageAttestation(loadFixture(), matchingContext());
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.reasons).toContain("signature proves provenance, not future action safety");
  });

  it("denies an untrusted signer or signature mismatch", () => {
    expect(
      evaluatePackageAttestation(loadFixture(), matchingContext({ trusted_signers: ["other"] }))
        .decision
    ).toBe("DENY");
    expect(
      evaluatePackageAttestation(
        { ...loadFixture(), signature: "sha256:forged-attestation" },
        matchingContext()
      ).reasons
    ).toContain("signature mismatch denies attestation");
  });

  it("denies a package digest or scope mismatch", () => {
    expect(
      evaluatePackageAttestation(
        loadFixture(),
        matchingContext({ expected_package_digest: "sha256:other-package" })
      ).reasons
    ).toContain("package digest mismatch denies attestation");
    expect(
      evaluatePackageAttestation(loadFixture(), matchingContext({ approved_scope: "production" }))
        .reasons
    ).toContain("scope mismatch denies attestation");
  });

  it("denies revoked, expired, or stale evidence", () => {
    expect(
      evaluatePackageAttestation({ ...loadFixture(), revoked: true }, matchingContext()).decision
    ).toBe("DENY");
    expect(
      evaluatePackageAttestation(loadFixture(), matchingContext({ now_ms: 5000 })).decision
    ).toBe("DENY");
    expect(
      evaluatePackageAttestation(loadFixture(), matchingContext({ now_ms: 2501 })).reasons
    ).toContain("stale or future evidence denies launch");
  });

  it("denies clearing revoked without a matching signature", () => {
    const revoked = { ...loadFixture(), revoked: true };
    revoked.signature = computeAttestationSignature(revoked);
    expect(evaluatePackageAttestation(revoked, matchingContext()).decision).toBe("DENY");
    const cleared = { ...revoked, revoked: false };
    const verdict = evaluatePackageAttestation(cleared, matchingContext());
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("signature mismatch denies attestation");
  });

  it("does not treat a matching signature as future-action safety", () => {
    const verdict = evaluatePackageAttestation(
      { ...loadFixture(), claimed_future_safety: true },
      matchingContext()
    );
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.reasons).toContain("signature proves provenance, not future action safety");
  });
});
