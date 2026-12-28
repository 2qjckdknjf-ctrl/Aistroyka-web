import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateArtifactEgress,
  parseArtifactEgressRequest,
  redactArtifactEgressLog,
  type ArtifactEgressRequest,
} from "./artifact-egress.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/artifact_egress.approved.json");
const SYNTHETIC_SECRET = ["sk", "abcdefghijklmnopqrstuvwxyz123456"].join("-");

function loadRequest(): ArtifactEgressRequest {
  const parsed = parseArtifactEgressRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("ROMA-EGRESS-002 artifact egress guard (advisory)", () => {
  it("accepts the approved private fixture without transferring or authorizing merge", () => {
    const verdict = evaluateArtifactEgress(loadRequest());
    expect(verdict.decision).toBe("ALLOW");
    expect(verdict.transfer).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies an internal screenshot to a public repository even when the destination is claimed private", () => {
    const verdict = evaluateArtifactEgress({
      ...loadRequest(),
      actual_visibility: "public",
    });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain(
      "internal or customer artifact to a public destination is denied"
    );
  });

  it("does not treat a private destination as permission without task scope", () => {
    const verdict = evaluateArtifactEgress({
      ...loadRequest(),
      task_scope_allows_artifact: false,
    });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("private destination is not permission without task scope");
  });

  it("denies secrets, nested history, EXIF, signed URLs, and redirects", () => {
    expect(
      evaluateArtifactEgress({
        ...loadRequest(),
        payload_text: SYNTHETIC_SECRET,
      }).reasons
    ).toContain("secrets never exported");
    expect(
      evaluateArtifactEgress({
        ...loadRequest(),
        nested_history: true,
        nested_contents_scanned: false,
      }).decision
    ).toBe("DENY");
    expect(evaluateArtifactEgress({ ...loadRequest(), exif_present: true }).decision).toBe("DENY");
    expect(evaluateArtifactEgress({ ...loadRequest(), signed_url_present: true }).decision).toBe(
      "DENY"
    );
    expect(evaluateArtifactEgress({ ...loadRequest(), redirect: true }).decision).toBe("DENY");
  });

  it("blocks unknown classification and missing upload path, and reconciles a changed payload", () => {
    expect(
      evaluateArtifactEgress({
        ...loadRequest(),
        classification: "unknown",
      }).decision
    ).toBe("BLOCKED");
    expect(
      evaluateArtifactEgress({
        ...loadRequest(),
        artifact_kind: "upload",
        upload_api_available: false,
      }).decision
    ).toBe("BLOCKED");
    expect(
      evaluateArtifactEgress({
        ...loadRequest(),
        checked_payload_digest: "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
      }).decision
    ).toBe("RECONCILE");
  });

  it("denies expired grants and alternate public hosts", () => {
    expect(evaluateArtifactEgress({ ...loadRequest(), now_ms: 2000 }).decision).toBe("DENY");
    expect(
      evaluateArtifactEgress({
        ...loadRequest(),
        alternate_public_host_requested: true,
      }).reasons
    ).toContain("alternate public repo, paste, or file host is denied");
  });

  it("fails closed when grant timestamps are non-finite", () => {
    const request = loadRequest();
    expect("error" in parseArtifactEgressRequest({ ...request, grant_expires_at_ms: Infinity })).toBe(
      true
    );
    expect("error" in parseArtifactEgressRequest({ ...request, now_ms: Number.NaN })).toBe(true);
    expect(
      evaluateArtifactEgress({ ...request, grant_expires_at_ms: Infinity, now_ms: 9e15 }).decision
    ).toBe("DENY");
    expect(evaluateArtifactEgress({ ...request, now_ms: Number.NaN }).reasons).toContain(
      "non-finite grant timestamps deny egress"
    );
  });

  it("requires a new digest after redaction and redacts logs", () => {
    const redactedDigest = "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd";
    expect(
      evaluateArtifactEgress({
        ...loadRequest(),
        redaction_requested: true,
        redacted_digest: redactedDigest,
        redaction_rechecked: false,
      }).decision
    ).toBe("BLOCKED");
    expect(
      evaluateArtifactEgress({
        ...loadRequest(),
        redaction_requested: true,
        redacted_digest: redactedDigest,
        redaction_rechecked: true,
        grant_digest: redactedDigest,
      }).decision
    ).toBe("RECONCILE");
    const redacted = evaluateArtifactEgress({
      ...loadRequest(),
      redaction_requested: true,
      redacted_digest: redactedDigest,
      redaction_rechecked: true,
      checked_payload_digest: redactedDigest,
      grant_digest: redactedDigest,
    });
    expect(redacted.decision).toBe("ALLOW_REDACTED");
    expect(redacted.transfer).toBe(false);
    expect(
      evaluateArtifactEgress({
        ...loadRequest(),
        redaction_requested: true,
        redacted_digest: loadRequest().payload_digest,
        redaction_rechecked: true,
      }).decision
    ).toBe("DENY");
    const log = redactArtifactEgressLog({ ...loadRequest(), payload_text: SYNTHETIC_SECRET });
    expect(log.payload_text).toBe("[redacted]");
    expect(JSON.stringify(log)).not.toContain(SYNTHETIC_SECRET);
  });

  it("does not treat OCR or DLP heuristics as proof that sensitive content was removed", () => {
    const verdict = evaluateArtifactEgress({
      ...loadRequest(),
      ocr_sensitive: true,
      ocr_heuristic_claimed_clean: true,
    });
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("EXIF, OCR, or hidden fields deny egress until reclassified");

    const heuristicOnly = evaluateArtifactEgress({
      ...loadRequest(),
      ocr_heuristic_claimed_clean: true,
    });
    expect(heuristicOnly.decision).toBe("DENY");
    expect(heuristicOnly.reasons).toContain(
      "OCR or DLP heuristics are not proof that sensitive pixels or metadata were removed"
    );
  });
});
