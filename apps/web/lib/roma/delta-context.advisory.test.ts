import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateDeltaContext,
  parseDeltaContextRequest,
  type DeltaContextRequest,
} from "./delta-context.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/delta_context.snapshot.json");

function loadRequest(): DeltaContextRequest {
  const parsed = parseDeltaContextRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("GROW-OBSERVER-003 / GROW-BUDGET-001 delta context (advisory)", () => {
  it("accepts an in-order snapshot only as advisory and never executes or pays", () => {
    const request = loadRequest();
    const verdict = evaluateDeltaContext(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.paid_call).toBe(false);
    expect(verdict.skip_verification).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("reconciles a lost, missing, or out-of-order sequence instead of applying a blind update", () => {
    const request = loadRequest();
    expect(evaluateDeltaContext({ ...request, event_sequence: 9 }).decision).toBe("RECONCILE");
    expect(evaluateDeltaContext({ ...request, expected_next_sequence: 0, event_sequence: 0 }).decision).toBe(
      "RECONCILE"
    );
  });

  it("denies a poisoned delta and a cross-tenant cache namespace", () => {
    const request = loadRequest();
    expect(evaluateDeltaContext({ ...request, delta_poisoned: true }).decision).toBe("DENY");
    expect(evaluateDeltaContext({ ...request, request_tenant: "tenant-b" }).decision).toBe("DENY");
  });

  it("reconciles changed grants or a stale snapshot", () => {
    const request = loadRequest();
    expect(
      evaluateDeltaContext({
        ...request,
        current_permissions_digest: "sha256:delta-perm-v2",
      }).decision
    ).toBe("RECONCILE");
    expect(evaluateDeltaContext({ ...request, snapshot_stale: true }).decision).toBe("RECONCILE");
  });

  it("dedupes a replayed event and invalidates cache after revoke or delete", () => {
    const request = loadRequest();
    const replay = evaluateDeltaContext({
      ...request,
      seen_event_ids: [request.event_id],
    });
    expect(replay.decision).toBe("NOOP");
    expect(replay.execute).toBe(false);
    expect(evaluateDeltaContext({ ...request, cache_revoked: true }).decision).toBe("DENY");
    expect(evaluateDeltaContext({ ...request, cache_deleted: true }).decision).toBe("DENY");
  });

  it("treats unknown usage as pending and denies budget exhaustion or skipped verification", () => {
    const request = loadRequest();
    expect(evaluateDeltaContext({ ...request, usage_known: false }).reasons.join(" ")).toMatch(
      /pending, never zero/
    );
    expect(evaluateDeltaContext({ ...request, budget_exhausted: true }).decision).toBe("DENY");
    expect(evaluateDeltaContext({ ...request, skip_verification: true }).decision).toBe("DENY");
  });

  it("reconciles checkpoint lineage loss after retry or restart", () => {
    const verdict = evaluateDeltaContext({
      ...loadRequest(),
      retry: true,
      checkpoint_lineage: "lineage-old",
    });
    expect(verdict.decision).toBe("RECONCILE");
    expect(verdict.paid_call).toBe(false);
  });

  it("reconciles an event digest mismatch and denies a zero reuse denominator", () => {
    const request = loadRequest();
    expect(
      evaluateDeltaContext({
        ...request,
        event_digest: "sha256:delta-event-tampered",
      }).decision
    ).toBe("RECONCILE");
    expect(
      evaluateDeltaContext({
        ...request,
        reuse_rubric_present: true,
        total_context_processed: 0,
      }).decision
    ).toBe("DENY");
  });

  it("rejects blank required bindings instead of matching an unbound snapshot", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8")) as Record<string, unknown>;
    expect("error" in parseDeltaContextRequest({ ...raw, cache_tenant: "  ", request_tenant: "" })).toBe(
      true
    );
    expect("error" in parseDeltaContextRequest({ ...raw, baseline_sha: "", current_baseline_sha: " " })).toBe(
      true
    );
    const request = loadRequest();
    expect(
      evaluateDeltaContext({
        ...request,
        cache_tenant: "",
        request_tenant: "",
        cache_project: "",
        request_project: "",
        cache_role: "",
        request_role: "",
      }).decision
    ).toBe("DENY");
    expect(
      evaluateDeltaContext({
        ...request,
        baseline_sha: "",
        current_baseline_sha: "",
        checkpoint_lineage: "",
        expected_lineage: "",
      }).decision
    ).toBe("DENY");
  });

  it("reconciles a replayed event whose digest does not match the expected digest", () => {
    const request = loadRequest();
    expect(
      evaluateDeltaContext({
        ...request,
        seen_event_ids: [request.event_id],
        event_digest: "sha256:delta-event-tampered",
      }).decision
    ).toBe("RECONCILE");
  });
});
