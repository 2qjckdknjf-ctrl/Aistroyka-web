type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

const SEAT_LIMIT_RE =
  /^Workspace has (\d+) members; selected plan includes (\d+) seats\. Remove members or choose a larger plan\.$/;
const PLAN_PRICE_RE = /^Price for plan_key '.+' is not configured$/;

const CHECKOUT_ERROR_KEY: Record<string, string> = {
  Unauthorized: "errors.unauthorized",
  unauthorized: "errors.unauthorized",
  "Authentication required": "errors.unauthorized",
  "Insufficient rights": "errors.insufficientRights",
  "Tenant required": "errors.tenantRequired",
  "Tenant context required": "errors.tenantRequired",
  "Workspace required": "errors.workspaceRequired",
  "Unable to create workspace": "errors.unableToCreateWorkspace",
  "Invalid origin": "errors.invalidOrigin",
  "Invalid return URL": "errors.invalidReturnUrl",
  "success_url and cancel_url required": "errors.checkoutUrlsRequired",
  service_unavailable: "errors.billingUnavailable",
  "Billing not configured": "errors.billingUnavailable",
  "STRIPE_PRICE_ID not set": "errors.planNotConfigured",
  "AI overage price is not configured": "errors.planNotConfigured",
  "Manage the existing subscription in billing": "errors.existingSubscription",
  "No checkout URL": "errors.noCheckoutUrl",
  "Payment is being synchronized; open billing": "errors.paymentSynchronizing",
  "Checkout selection changed; please retry": "errors.checkoutSelectionChanged",
  "Checkout storage unavailable": "errors.checkoutStorageUnavailable",
  "Billing lookup unavailable": "errors.billingUnavailable",
  "Billing storage unavailable": "errors.billingUnavailable",
  "Choose a paid plan first": "errors.paidPlanRequired",
  "Subscription must be active to buy AI packs": "errors.subscriptionInactive",
};

const SUPPORT_ERROR_KEY: Record<string, string> = {
  Unauthorized: "errors.unauthorized",
  unauthorized: "errors.unauthorized",
  "Unable to load tickets.": "errors.unableToLoadTickets",
  "Invalid support request payload.": "errors.invalidPayload",
  "Unable to create ticket.": "errors.unableToCreateTicket",
  "Ticket created, but first message failed to save.": "errors.firstMessageFailed",
  "Ticket not found.": "errors.ticketNotFound",
  "Unable to load messages.": "errors.unableToLoadMessages",
  "Invalid message payload.": "errors.invalidPayload",
  "Unable to save support message.": "errors.unableToSaveMessage",
};

const ONBOARDING_ERROR_KEY: Record<string, string> = {
  Unauthorized: "errors.unauthorized",
  unauthorized: "errors.unauthorized",
  "Invitation not found or expired": "errors.invitationNotFound",
  "Invitation expired": "errors.invitationExpired",
  "Invitation was sent to another email. Sign in with that account.": "errors.invitationWrongEmail",
  "Unable to join the workspace.": "errors.unableToJoin",
  "Unable to sync account membership for this workspace.": "errors.unableToSyncMembership",
  "Invalid onboarding payload.": "errors.invalidPayload",
  "Invalid persona.": "errors.invalidPersona",
  "Unable to create workspace.": "errors.unableToCreateWorkspace",
  "Failed to persist onboarding profile.": "errors.persistFailed",
};

function translateMappedError(
  raw: string | undefined,
  t: Translate,
  table: Record<string, string>,
  fallbackKey: string
): string {
  if (raw == null || raw.trim() === "") return t(fallbackKey);
  const key = table[raw];
  if (key) return t(key);
  return t(fallbackKey);
}

/** Map known checkout API errors to `subscriptionOnboarding` copy. Unknown text uses the generic checkout error. */
export function translateCheckoutError(raw: string | undefined, t: Translate): string {
  if (raw == null || raw.trim() === "") return t("errors.generic");
  if (PLAN_PRICE_RE.test(raw)) return t("errors.planNotConfigured");
  const seatMatch = raw.match(SEAT_LIMIT_RE);
  if (seatMatch) {
    return t("errors.seatLimit", {
      occupied: Number(seatMatch[1]),
      included: Number(seatMatch[2]),
    });
  }
  return translateMappedError(raw, t, CHECKOUT_ERROR_KEY, "errors.generic");
}

/** Map known support API errors to `dashboard.supportPage` copy. */
export function translateSupportError(
  raw: string | undefined,
  t: Translate,
  fallbackKey: "createFailed" | "sendFailed"
): string {
  return translateMappedError(raw, t, SUPPORT_ERROR_KEY, fallbackKey);
}

/** Map known onboarding API errors to `onboarding` copy. */
export function translateOnboardingError(raw: string | undefined, t: Translate): string {
  return translateMappedError(raw, t, ONBOARDING_ERROR_KEY, "defaultError");
}
