import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateReportingSnapshot,
  parseReportingSnapshotRequest,
  type ReportingSnapshotRequest,
} from "./reporting-snapshot.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/reporting_snapshot.offline.json");

function loadRequest(): ReportingSnapshotRequest {
  const parsed = parseReportingSnapshotRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

describe("ROMA-OBS-001 reporting snapshot (advisory)", () => {
  it("reports coverage, latency, recurrence and cost from the offline fixture", () => {
    const snapshot = evaluateReportingSnapshot(loadRequest());
    expect(snapshot.source).toBe("offline");
    expect(snapshot.coverage_percent).toBe(0.7);
    expect(snapshot.p50_latency_ms).toBe(120);
    expect(snapshot.p95_latency_ms).toBe(400);
    expect(snapshot.incident_recurrence).toBe(0.25);
    expect(snapshot.cost_per_verified_requirement).toBe(3);
    expect(snapshot.autonomy_promoted).toBe(false);
    expect(snapshot.advisory).toBe(true);
  });

  it("marks an empty coverage denominator unavailable instead of 100%", () => {
    const snapshot = evaluateReportingSnapshot({
      ...loadRequest(),
      coverage_fresh: 0,
      coverage_missing: 0,
      coverage_stale: 0,
    });
    expect(snapshot.coverage_percent).toBe("unavailable");
    expect(snapshot.coverage_percent).not.toBe(1);
  });

  it("marks cost unavailable when no requirement is verified or cost is unknown", () => {
    const request = loadRequest();
    expect(
      evaluateReportingSnapshot({ ...request, verified_requirements: 0 }).cost_per_verified_requirement
    ).toBe("unavailable");
    expect(
      evaluateReportingSnapshot({ ...request, cost_known: false, cost_total: null })
        .cost_per_verified_requirement
    ).toBe("unavailable");
  });

  it("keeps live statistics labeled separately from offline eval", () => {
    const live = evaluateReportingSnapshot({ ...loadRequest(), source: "live" });
    expect(live.source).toBe("live");
    expect(live.reasons).toContain("live statistics are reported separately from offline eval");
  });

  it("does not raise autonomy when a low-risk success requests it", () => {
    const snapshot = evaluateReportingSnapshot({
      ...loadRequest(),
      autonomy_raise_requested: true,
    });
    expect(snapshot.autonomy_promoted).toBe(false);
    expect(snapshot.reasons).toContain(
      "successful low-risk tasks do not raise autonomy or permissions"
    );
  });

  it("reports missing and stale evidence instead of treating them as fresh coverage", () => {
    const snapshot = evaluateReportingSnapshot(loadRequest());
    expect(snapshot.coverage_missing).toBe(2);
    expect(snapshot.coverage_stale).toBe(1);
    expect(snapshot.coverage_fresh).toBe(7);
  });
});
