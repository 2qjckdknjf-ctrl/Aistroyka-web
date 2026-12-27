type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

const ACCEPT_INVITE_ERROR_KEY: Record<string, string> = {
  Unauthorized: "acceptUnauthorized",
  unauthorized: "acceptUnauthorized",
  "token is required": "acceptTokenRequired",
  "Unable to load invitation.": "acceptUnableToLoad",
  "Invitation not found or expired": "acceptNotFound",
  "Invitation not found or expired.": "acceptNotFound",
  "Invitation expired": "acceptExpired",
  "Invitation expired.": "acceptExpired",
  "Invitation was sent to another email. Sign in with that account.": "acceptWrongEmail",
  "No available paid seats. Ask the workspace owner to add seats in billing.": "acceptNoSeats",
  "Team invitations are not available on this environment yet. Apply the latest database migrations (tenant_invitations), then retry.":
    "acceptMigrationsRequired",
  "Unable to join the workspace. Try again or contact support.": "acceptUnableToJoin",
  "Unable to sync account membership for this workspace.": "acceptUnableToSync",
};

const WORKSPACE_ERROR_PREFIXES = [
  "Workspace provisioning requires",
  "Unable to load tenant account linkage:",
  "Failed to sync account membership:",
];

function isWorkspaceInviteError(raw: string): boolean {
  if (WORKSPACE_ERROR_PREFIXES.some((prefix) => raw.startsWith(prefix))) return true;
  return /^Tenant .+ has no account_id\./.test(raw);
}

/** Map known accept-invite API errors to `team` copy. Unknown text uses the generic accept error. */
export function translateAcceptInviteError(raw: string | undefined, t: Translate): string {
  if (raw == null || raw.trim() === "") return t("acceptError");
  const key = ACCEPT_INVITE_ERROR_KEY[raw];
  if (key) return t(key);
  if (isWorkspaceInviteError(raw)) return t("acceptWorkspaceUnavailable");
  return t("acceptError");
}

export function translateInviteRole(role: string | undefined, t: Translate): string {
  switch (role) {
    case "owner":
      return t("owner");
    case "admin":
      return t("admin");
    case "member":
      return t("member");
    case "viewer":
      return t("viewer");
    case undefined:
    case "":
      return "";
    default:
      return role;
  }
}
