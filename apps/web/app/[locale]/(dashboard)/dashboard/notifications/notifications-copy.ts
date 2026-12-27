type Translate = (key: string, values?: Record<string, string | number>) => string;

const TITLE_KEYS: Record<string, string> = {
  "New report submitted": "titleReportSubmitted",
  "Document submitted for review": "titleDocumentSubmitted",
  "Document resubmitted for review": "titleDocumentResubmitted",
  "New issue created": "titleIssueCreated",
  "Issue in review": "titleIssueInReview",
  "Issue resolved": "titleIssueResolved",
  "Issue closed": "titleIssueClosed",
  "Document approved": "titleDocumentApproved",
  "Document rejected": "titleDocumentRejected",
  "Document changes requested": "titleDocumentChangesRequested",
  "New task message": "titleTaskMessage",
  "Task message": "titleTaskMessage",
};

const RULE_LABELS: Record<string, string> = {
  "Handover blocked": "ruleHandoverBlocked",
  "Blocking punch list": "ruleBlockingPunch",
  "Stale discussion (awaiting manager)": "ruleStaleDiscussion",
  "Aftercare / warranty open": "ruleAftercareOpen",
};

const STAKEHOLDER_TITLE_KEYS: Record<string, string> = {
  "Project invitation": "stakeholderInviteTitle",
  "Reminder: invitation pending": "stakeholderInviteReminderTitle",
  "Action requested": "stakeholderActionRequestedTitle",
  Update: "stakeholderUpdateTitle",
};

const STAKEHOLDER_BODY_KEYS: Record<string, string> = {
  "You were invited to the client portal.": "stakeholderInviteBody",
  "Your invitation is still waiting. Open the link from your email to continue.":
    "stakeholderInviteReminderBody",
  "Your input is needed on this project.": "stakeholderActionRequestedBody",
  "This request is still open — please respond when you can.": "stakeholderReminderBody",
};

export function localizeManagerNotificationTitle(title: string, t: Translate): string {
  const exact = TITLE_KEYS[title];
  if (exact) return t(exact);

  const recurring = title.match(/^Recurring: (.+) — (.+)$/);
  if (recurring) {
    const ruleKey = RULE_LABELS[recurring[1]];
    return t("titleRecurring", {
      rule: ruleKey ? t(ruleKey) : recurring[1],
      project: recurring[2],
    });
  }

  return title;
}

export function localizeManagerNotificationBody(
  body: string | null | undefined,
  t: Translate,
): string | null {
  if (!body) return null;
  const report = body.match(/^Report ([0-9a-fA-F]{8})…$/);
  if (report) return t("bodyReportRef", { ref: report[1] });

  const cadence = body.match(/^Scheduled operational check \((daily|weekly|every_n_days)\)\.$/);
  if (cadence) {
    return t("bodyScheduledCheck", { cadence: t(`cadence_${cadence[1]}`) });
  }

  if (body === "Photo") return t("bodyPhoto");
  if (body === "Video") return t("bodyVideo");
  return body;
}

export function localizeStakeholderNotificationTitle(title: string, t: Translate): string {
  const exact = STAKEHOLDER_TITLE_KEYS[title];
  if (exact) return t(exact);
  if (title === "Reminder: open request") return t("stakeholderReminderOpenRequest");
  const reminder = title.match(/^Reminder: (.+)$/);
  if (reminder) return t("stakeholderReminderNamed", { title: reminder[1] });
  return title;
}

export function localizeStakeholderNotificationBody(
  body: string | null | undefined,
  t: Translate,
): string | null {
  if (!body) return null;
  const key = STAKEHOLDER_BODY_KEYS[body];
  return key ? t(key) : body;
}
