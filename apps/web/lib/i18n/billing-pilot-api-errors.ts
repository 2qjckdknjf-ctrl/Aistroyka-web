type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

const BILLING_PILOT_ERROR_KEY: Record<string, string> = {
  "workspaceId query param required": "billingPilotWorkspaceRequired",
  "workspaceId required": "billingPilotWorkspaceRequired",
  "workspaceId must be valid UUID": "billingPilotWorkspaceInvalid",
  "Invalid JSON body": "billingPilotInvalidBody",
  "Service unavailable": "billingPilotUnavailable",
  "Failed to load diagnostics": "failedToFetch",
  forbidden: "billingPilotForbidden",
  session_stale: "billingPilotSessionStale",
  rate_limited: "billingPilotRateLimited",
  misconfigured: "billingPilotUnavailable",
  "Workspace not in DB pilot cohort (may be env-only; remove from BILLING_PILOT_WORKSPACE_IDS)":
    "billingPilotNotInCohort",
};

/** Map known billing-pilot API errors to `dashboardDetail` copy. */
export function translateBillingPilotError(raw: string | undefined, t: Translate): string {
  if (raw == null || raw.trim() === "") return t("unknownError");
  const key = BILLING_PILOT_ERROR_KEY[raw];
  if (key) return t(key);
  return t("unknownError");
}
