type Translate = (key: string, values?: Record<string, string | number>) => string;

const PRIMARY_REASON_KEYS: Record<string, string> = {
  "No major operational pressures from current signals.": "reviewPackReasonHealthy",
  "Budget: actual exceeds planned.": "reviewPackReasonBudgetOver",
  "Budget pressure — spending close to limit or line overruns.": "reviewPackReasonBudgetNear",
  "Budget signals need review.": "reviewPackReasonBudgetReview",
  "Punch list items block handover until cleared.": "reviewPackReasonPunch",
  "Schedule: overdue milestones.": "reviewPackReasonSchedule",
  "Documents awaiting approval.": "reviewPackReasonApprovals",
  "Client requests need a response.": "reviewPackReasonClientRequests",
  "Open change orders in flight.": "reviewPackReasonChangeOrders",
  "Open stakeholder discussions.": "reviewPackReasonDiscussions",
  "Handover readiness blocked — see project handover panel.": "reviewPackReasonHandover",
  "Active aftercare / warranty requests.": "reviewPackReasonAftercare",
  "Open project issues.": "reviewPackReasonIssues",
  "Field reports awaiting review.": "reviewPackReasonReports",
  "Multiple risk signals — review project summary.": "reviewPackReasonCritical",
  "Some follow-up recommended.": "reviewPackReasonFollowUp",
};

const STATUS_KEYS: Record<string, string> = {
  Draft: "reviewPackStatusDraft",
  "In progress": "reviewPackStatusActive",
  "Needs attention": "reviewPackStatusAtRisk",
  Blocked: "reviewPackStatusBlocked",
  Completed: "reviewPackStatusCompleted",
};

const HEALTH_KEYS: Record<string, string> = {
  Good: "reviewPackHealthGood",
  "Attention needed": "reviewPackHealthWarning",
  Critical: "reviewPackHealthCritical",
};

const ACTION_KEYS: Record<string, string> = {
  "Review cost position and variance with finance / project lead.": "reviewPackActionBudget",
  "Clear handover blockers in priority order before closing.": "reviewPackActionHandover",
  "Resolve or downgrade blocking punch items before handover.": "reviewPackActionPunch",
  "Clear document approvals awaiting decision.": "reviewPackActionApprovals",
  "Review submitted field reports in Approvals.": "reviewPackActionReports",
  "Respond to client requests and open discussions.": "reviewPackActionClient",
  "Triage open aftercare / warranty requests.": "reviewPackActionAftercare",
  "Clear overdue commercial billing lines and confirm payment status.": "reviewPackActionCommercial",
  "Maintain current cadence; no single dominant executive action.": "reviewPackActionMaintain",
};

const RECENT_EXACT_KEYS: Record<string, string> = {
  "Project ready for handover": "reviewPackRecentHandoverReady",
  "Project handed over to client": "reviewPackRecentHandedOver",
  "Project marked completed": "reviewPackRecentCompleted",
  "You joined the client portal": "reviewPackRecentYouJoined",
};

const RECENT_PREFIXES: Array<{ prefix: string; key: string }> = [
  { prefix: "Change order implemented: ", key: "reviewPackRecentChangeOrderImplemented" },
  { prefix: "Change order: ", key: "reviewPackRecentChangeOrder" },
  { prefix: "Discussion opened: ", key: "reviewPackRecentDiscussionOpened" },
  { prefix: "Discussion resolved: ", key: "reviewPackRecentDiscussionResolved" },
  { prefix: "Request created: ", key: "reviewPackRecentRequestCreated" },
  { prefix: "Response received: ", key: "reviewPackRecentResponseReceived" },
  { prefix: "Request completed: ", key: "reviewPackRecentRequestCompleted" },
  { prefix: "Request cancelled: ", key: "reviewPackRecentRequestCancelled" },
  { prefix: "Request updated: ", key: "reviewPackRecentRequestUpdated" },
  { prefix: "Invitation sent: ", key: "reviewPackRecentInviteSent" },
  { prefix: "Stakeholder joined portal: ", key: "reviewPackRecentStakeholderJoined" },
];

export function localizeReviewPackReason(reason: string, t: Translate): string {
  const key = PRIMARY_REASON_KEYS[reason];
  return key ? t(key) : reason;
}

export function localizeReviewPackStatus(label: string, t: Translate): string {
  const key = STATUS_KEYS[label];
  return key ? t(key) : label;
}

export function localizeReviewPackHealth(label: string, t: Translate): string {
  const key = HEALTH_KEYS[label];
  return key ? t(key) : label;
}

export function localizeReviewPackMetaSummarizes(text: string, t: Translate): string {
  if (
    text ===
    "Portfolio control posture, budget, handover, aftercare, and recent client/stakeholder activity."
  ) {
    return t("reviewPackSummary");
  }
  return text;
}

export function localizeReviewPackBudgetNarrative(text: string, t: Translate): string {
  const over = text.match(/^Actual costs exceed planned total \((.+)\)\.$/);
  if (over) return t("reviewPackBudgetOver", { currency: over[1] });
  const near = text.match(/^Spend is approaching the planned budget limit \((.+)\)\.$/);
  if (near) return t("reviewPackBudgetNear", { currency: near[1] });
  const tracked = text.match(/^Planned vs actual tracked in (.+)\.$/);
  if (tracked) return t("reviewPackBudgetTracked", { currency: tracked[1] });
  return text;
}

export function localizeReviewPackCommercialNarrative(text: string, t: Translate): string {
  if (text === "No commercial billing lines recorded yet.") {
    return t("reviewPackCommercialNone");
  }
  const overdue = text.match(
    /^(\d+) line\(s\) overdue or unpaid past due date\. Open (.+) (\S+) outstanding \(lines matching budget currency\)\.$/,
  );
  if (overdue) {
    return t("reviewPackCommercialOverdue", {
      count: Number(overdue[1]),
      amount: overdue[2],
      currency: overdue[3],
    });
  }
  const open = text.match(
    /^(\d+) billing line\(s\)\. Open (.+) (\S+) outstanding \(issued \/ due \/ overdue, matching budget currency\)\.$/,
  );
  if (open) {
    return t("reviewPackCommercialOpen", {
      count: Number(open[1]),
      amount: open[2],
      currency: open[3],
    });
  }
  return text;
}

export function localizeReviewPackAftercareNarrative(text: string, t: Translate): string {
  if (text === "No open aftercare requests.") return t("reviewPackAftercareNone");
  const open = text.match(/^(\d+) open service request\(s\) require triage or follow-up\.$/);
  if (open) return t("reviewPackAftercareOpen", { count: Number(open[1]) });
  return text;
}

export function localizeReviewPackAction(text: string, t: Translate): string {
  const key = ACTION_KEYS[text];
  return key ? t(key) : text;
}

export function localizeReviewPackRecentTitle(title: string, t: Translate): string {
  const exact = RECENT_EXACT_KEYS[title];
  if (exact) return t(exact);
  for (const item of RECENT_PREFIXES) {
    if (title.startsWith(item.prefix)) {
      return t(item.key, { title: title.slice(item.prefix.length) });
    }
  }
  return title;
}
