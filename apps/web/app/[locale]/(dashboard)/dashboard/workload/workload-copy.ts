import { portfolioReasonMessageKey } from "@/components/canon/portfolio-reason-label";

type Translate = (key: string, values?: Record<string, string | number>) => string;

const TITLE_PREFIXES: Array<{ prefix: string; key: string }> = [
  { prefix: "Overdue milestones", key: "workloadTitleOverdueMilestones" },
  { prefix: "Budget over planned", key: "workloadTitleBudgetOverPlanned" },
  { prefix: "Documents awaiting decision", key: "workloadTitleDocumentsAwaiting" },
  { prefix: "Blocking punch list", key: "workloadTitleBlockingPunch" },
  { prefix: "Aftercare / warranty", key: "workloadTitleAftercare" },
  { prefix: "Overdue customer decisions", key: "workloadTitleOverdueCustomerDecisions" },
  { prefix: "Customer decisions pending", key: "workloadTitleCustomerDecisionsPending" },
  { prefix: "Discussion needs your response", key: "workloadTitleDiscussionNeedsResponse" },
  { prefix: "Handover blocked", key: "workloadTitleHandoverBlocked" },
  { prefix: "Portfolio critical", key: "workloadTitlePortfolioCritical" },
  { prefix: "Governance case", key: "workloadTitleGovernanceCase" },
  { prefix: "Client action needed", key: "workloadTitleClientActionNeeded" },
  { prefix: "Discussion needs you", key: "workloadTitleDiscussionNeedsYou" },
];

const RULE_LABELS: Array<{ english: string; key: string }> = [
  { english: "Handover blocked", key: "recurringKindHandoverBlocked" },
  { english: "Blocking punch list", key: "recurringKindBlockingPunch" },
  { english: "Stale discussion (awaiting manager)", key: "recurringKindStaleDiscussion" },
  { english: "Aftercare / warranty open", key: "recurringKindAftercareOpen" },
];

const RULE_KINDS: Record<string, string> = {
  handover_blocked_followup: "recurringKindHandoverBlocked",
  blocking_defects_followup: "recurringKindBlockingPunch",
  stale_discussion_manager: "recurringKindStaleDiscussion",
  aftercare_open_review: "recurringKindAftercareOpen",
};

function restAfterPrefix(value: string, prefix: string): string | null {
  const needle = `${prefix} — `;
  return value.startsWith(needle) ? value.slice(needle.length) : null;
}

export function localizeWorkloadPriority(priority: string, tDetail: Translate): string {
  switch (priority) {
    case "urgent":
      return tDetail("urgent");
    case "high":
      return tDetail("high");
    case "normal":
      return tDetail("normal");
    default:
      return priority;
  }
}

export function localizeRecurringKind(kind: string, tDetail: Translate): string {
  const key = RULE_KINDS[kind];
  return key ? tDetail(key) : kind.replace(/_/g, " ");
}

export function localizeRecurringCadence(
  cadence: string,
  cadenceDays: number | null,
  tDetail: Translate,
): string {
  switch (cadence) {
    case "daily":
      return tDetail("cadenceDaily");
    case "weekly":
      return tDetail("cadenceWeekly");
    case "every_n_days":
      return tDetail("cadenceEveryNDays", { days: cadenceDays ?? 7 });
    default:
      return cadence;
  }
}

export function localizeWorkloadTitle(title: string, tDetail: Translate): string {
  const pendingReports = title.match(/^(\d+) field report\(s\) awaiting review$/);
  if (pendingReports) {
    return tDetail("workloadTitlePendingReports", { count: Number(pendingReports[1]) });
  }

  for (const rule of RULE_LABELS) {
    const projectName = restAfterPrefix(title, `Automation reminder — ${rule.english}`);
    if (projectName != null) {
      return tDetail("workloadTitleAutomationReminder", {
        rule: tDetail(rule.key),
        project: projectName,
      });
    }
  }

  for (const item of TITLE_PREFIXES) {
    const projectOrTitle = restAfterPrefix(title, item.prefix);
    if (projectOrTitle != null) {
      return tDetail(item.key, { project: projectOrTitle, title: projectOrTitle });
    }
  }

  return title;
}

export function localizeWorkloadReason(
  reason: string,
  tDetail: Translate,
  tCanon: Translate,
): string {
  const portfolioKey = portfolioReasonMessageKey(reason);
  if (portfolioKey) return tCanon(portfolioKey);

  if (reason === "Submitted reports need manager approval across your projects.") {
    return tDetail("workloadReasonPendingReports");
  }
  if (reason === "Actual costs exceed planned total for this project.") {
    return tDetail("workloadReasonBudgetOverPlanned");
  }

  const milestones = reason.match(/^(\d+) active milestone\(s\) past target date\.$/);
  if (milestones) {
    return tDetail("workloadReasonOverdueMilestones", { count: Number(milestones[1]) });
  }

  const documents = reason.match(
    /^(\d+) document\(s\) under review need approval or rejection\.$/,
  );
  if (documents) {
    return tDetail("workloadReasonDocumentsAwaiting", { count: Number(documents[1]) });
  }

  const defects = reason.match(/^(\d+) defect\(s\) marked as blocking handover\.$/);
  if (defects) {
    return tDetail("workloadReasonBlockingPunch", { count: Number(defects[1]) });
  }

  const aftercare = reason.match(
    /^(\d+) open service request\(s\) need triage or follow-up\.$/,
  );
  if (aftercare) {
    return tDetail("workloadReasonAftercare", { count: Number(aftercare[1]) });
  }

  const overdueDecisions = reason.match(
    /^(\d+) decision request\(s\) past due · (\d+) open total\.$/,
  );
  if (overdueDecisions) {
    return tDetail("workloadReasonOverdueCustomerDecisions", {
      overdue: Number(overdueDecisions[1]),
      open: Number(overdueDecisions[2]),
    });
  }

  const openDecisions = reason.match(
    /^(\d+) customer decision request\(s\) are still open\.$/,
  );
  if (openDecisions) {
    return tDetail("workloadReasonCustomerDecisionsPending", {
      count: Number(openDecisions[1]),
    });
  }

  const discussions = reason.match(
    /^(\d+) structured discussion\(s\) await the project team\.$/,
  );
  if (discussions) {
    return tDetail("workloadReasonDiscussionNeedsResponse", {
      count: Number(discussions[1]),
    });
  }

  const handover = reason.match(
    /^(\d+) readiness issue\(s\) before handover can complete\.$/,
  );
  if (handover) {
    return tDetail("workloadReasonHandoverBlocked", { count: Number(handover[1]) });
  }

  const recurring = reason.match(
    /^Raised by recurring rule "([^"]+)" \(last fired ([0-9-]+)\)\. Review while the condition still applies\.$/,
  );
  if (recurring) {
    return tDetail("workloadReasonAutomationReminder", {
      rule: localizeRecurringKind(recurring[1], tDetail),
      date: recurring[2],
    });
  }

  const clientRequests = reason.match(/^(\d+) open request\(s\) require your response\.$/);
  if (clientRequests) {
    return tDetail("workloadReasonClientActionNeeded", {
      count: Number(clientRequests[1]),
    });
  }

  const topics = reason.match(/^(\d+) topic\(s\) await your input\.$/);
  if (topics) {
    return tDetail("workloadReasonDiscussionNeedsYou", { count: Number(topics[1]) });
  }

  return reason;
}
