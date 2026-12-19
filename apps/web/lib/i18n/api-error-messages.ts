type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

/** English/backend `error` strings → `apiErrors` message keys */
const API_ERROR_KEY: Record<string, string> = {
  "Insufficient rights": "insufficientRights",
  "Project not found": "projectNotFound",
  "Tenant required": "tenantRequired",
  "Client portal is not enabled": "clientPortalNotEnabled",
  "Not available": "notAvailable",
  "Missing project id": "missingProjectId",
  "Update failed": "updateFailed",
  "Manager access required": "managerAccessRequired",
  "Unable to build digest": "unableToBuildDigest",
  "Failed to load": "genericLoadFailed",
  "Failed to load digest": "genericLoadFailed",
  "Failed to load notifications": "genericLoadFailed",
  "Failed to load portfolio": "genericLoadFailed",
  "Failed to load manager actions": "genericLoadFailed",
  "Failed to load AI runtime summary": "genericLoadFailed",
  "Failed to load Trust dashboard.": "genericLoadFailed",
  "Failed to load AI Governance dashboard.": "genericLoadFailed",
  "Failed to load alerts": "genericLoadFailed",
  "Failed to load review pack": "genericLoadFailed",
  "Failed": "genericLoadFailed",
  "Transition failed": "genericLoadFailed",
  "Could not submit": "genericLoadFailed",
  "Create failed": "createFailed",
  "Save failed": "saveFailed",
  "Not found": "notFound",
  Forbidden: "forbidden",
  Unauthorized: "unauthorized",
  "Invalid JSON": "invalidJson",
  "token is required": "tokenRequired",
  "Sign in with the email address this invitation was sent to.": "invitationEmailMismatch",
  "Invitation is no longer valid": "invitationNoLongerValid",
  "Invitation expired": "invitationExpired",
  "Invitation not found": "invitationNotFound",
  "Unable to join workspace for this project": "invitationJoinFailed",
  "Unable to update workspace role for portal access": "invitationRoleUpdateFailed",
  "Activation failed": "invitationActivationFailed",
};

/**
 * Map known API error strings to `apiErrors` translations; pass through unknown text (e.g. validation detail).
 */
export function translateApiError(raw: string | undefined, t: Translate): string {
  if (raw == null || raw.trim() === "") return t("genericLoadFailed");
  const key = API_ERROR_KEY[raw];
  if (key) return t(key);
  return raw;
}
