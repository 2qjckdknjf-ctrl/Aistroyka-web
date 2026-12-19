import { describe, expect, it } from "vitest";
import {
  localizeManagerNotificationBody,
  localizeManagerNotificationTitle,
  localizeStakeholderNotificationBody,
  localizeStakeholderNotificationTitle,
} from "./notifications-copy";

const t = (key: string, values?: Record<string, string | number>) => {
  if (!values) return key;
  return `${key}:${JSON.stringify(values)}`;
};

describe("notifications-copy", () => {
  it("localizes known manager titles and recurring reminders", () => {
    expect(localizeManagerNotificationTitle("New report submitted", t)).toBe(
      "titleReportSubmitted",
    );
    expect(
      localizeManagerNotificationTitle("Recurring: Blocking punch list — Site A", t),
    ).toBe('titleRecurring:{"rule":"ruleBlockingPunch","project":"Site A"}');
    expect(localizeManagerNotificationTitle("Custom title", t)).toBe("Custom title");
  });

  it("localizes generated manager bodies and keeps user text", () => {
    expect(localizeManagerNotificationBody("Report 67368676…", t)).toBe(
      'bodyReportRef:{"ref":"67368676"}',
    );
    expect(
      localizeManagerNotificationBody("Scheduled operational check (daily).", t),
    ).toBe('bodyScheduledCheck:{"cadence":"cadence_daily"}');
    expect(localizeManagerNotificationBody("Need more photos", t)).toBe("Need more photos");
  });

  it("localizes stakeholder generated copy and keeps request titles", () => {
    expect(localizeStakeholderNotificationTitle("Project invitation", t)).toBe(
      "stakeholderInviteTitle",
    );
    expect(localizeStakeholderNotificationTitle("Reminder: Pick a date", t)).toBe(
      'stakeholderReminderNamed:{"title":"Pick a date"}',
    );
    expect(localizeStakeholderNotificationTitle("Pick a date", t)).toBe("Pick a date");
    expect(
      localizeStakeholderNotificationBody("You were invited to the client portal.", t),
    ).toBe("stakeholderInviteBody");
  });
});
