import { describe, expect, it } from "vitest";
import {
  localizeRecurringCadence,
  localizeRecurringKind,
  localizeWorkloadPriority,
  localizeWorkloadReason,
  localizeWorkloadTitle,
} from "./workload-copy";

const tDetail = (key: string, values?: Record<string, string | number>) => {
  if (!values) return key;
  return `${key}:${JSON.stringify(values)}`;
};
const tCanon = (key: string) => `canon:${key}`;

describe("workload-copy", () => {
  it("localizes known priorities and passes unknown tokens through", () => {
    expect(localizeWorkloadPriority("urgent", tDetail)).toBe("urgent");
    expect(localizeWorkloadPriority("high", tDetail)).toBe("high");
    expect(localizeWorkloadPriority("custom", tDetail)).toBe("custom");
  });

  it("localizes generated manager titles and keeps user-authored leftovers", () => {
    expect(localizeWorkloadTitle("2 field report(s) awaiting review", tDetail)).toBe(
      'workloadTitlePendingReports:{"count":2}',
    );
    expect(localizeWorkloadTitle("Budget over planned — Tower A", tDetail)).toBe(
      'workloadTitleBudgetOverPlanned:{"project":"Tower A","title":"Tower A"}',
    );
    expect(
      localizeWorkloadTitle(
        "Automation reminder — Blocking punch list — Site 4",
        tDetail,
      ),
    ).toBe(
      'workloadTitleAutomationReminder:{"rule":"recurringKindBlockingPunch","project":"Site 4"}',
    );
    expect(localizeWorkloadTitle("User authored title", tDetail)).toBe(
      "User authored title",
    );
  });

  it("localizes generated reasons, portfolio reasons, and stakeholder copy", () => {
    expect(
      localizeWorkloadReason(
        "Submitted reports need manager approval across your projects.",
        tDetail,
        tCanon,
      ),
    ).toBe("workloadReasonPendingReports");
    expect(
      localizeWorkloadReason("Schedule: overdue milestones.", tDetail, tCanon),
    ).toBe("canon:portfolioReasonSchedule");
    expect(
      localizeWorkloadReason(
        "1 open request(s) require your response.",
        tDetail,
        tCanon,
      ),
    ).toBe('workloadReasonClientActionNeeded:{"count":1}');
    expect(
      localizeWorkloadReason(
        'Raised by recurring rule "aftercare_open_review" (last fired 2026-12-19). Review while the condition still applies.',
        tDetail,
        tCanon,
      ),
    ).toBe(
      'workloadReasonAutomationReminder:{"rule":"recurringKindAftercareOpen","date":"2026-12-19"}',
    );
    expect(localizeWorkloadReason("Custom decision needed", tDetail, tCanon)).toBe(
      "Custom decision needed",
    );
  });

  it("localizes recurring kind and cadence labels", () => {
    expect(localizeRecurringKind("handover_blocked_followup", tDetail)).toBe(
      "recurringKindHandoverBlocked",
    );
    expect(localizeRecurringCadence("every_n_days", 7, tDetail)).toBe(
      'cadenceEveryNDays:{"days":7}',
    );
    expect(localizeRecurringCadence("daily", null, tDetail)).toBe("cadenceDaily");
  });
});
