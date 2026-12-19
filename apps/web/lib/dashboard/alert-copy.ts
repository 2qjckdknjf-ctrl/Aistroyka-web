type Translate = (key: string, values?: Record<string, string | number>) => string;

const ALERT_TYPE_KEYS: Record<string, string> = {
  ai_budget_exceeded: "alertTypeBudgetExceeded",
  ai_budget_soft_exceeded: "alertTypeBudgetSoft",
  job_fail_spike: "alertTypeJobFailSpike",
  slo_breach: "alertTypeSloBreach",
  quota_spike: "alertTypeQuotaSpike",
};

export function localizeAlertType(type: string, t: Translate): string {
  const key = ALERT_TYPE_KEYS[type];
  return key ? t(key) : type;
}

export function localizeAlertMessage(message: string, t: Translate): string {
  const exceeded = message.match(
    /^AI monthly budget exceeded \(spent ([0-9.]+) USD, budget ([0-9.]+) USD\)\.$/,
  );
  if (exceeded) {
    return t("alertMsgBudgetExceeded", { spent: exceeded[1], budget: exceeded[2] });
  }
  const soft = message.match(/^AI monthly usage reached (\d+)% of budget \(([0-9.]+) USD\)\.$/);
  if (soft) {
    return t("alertMsgBudgetSoft", { pct: soft[1], budget: soft[2] });
  }
  return message;
}

export function localizeAlertDestinationLabel(
  key: string | null | undefined,
  t: Translate,
): string | null {
  if (!key) return null;
  return t(key);
}
