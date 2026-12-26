const KNOWN_BILLING_ERROR_KEYS = new Set([
  "billing_unavailable",
  "owner_required",
  "seats_in_use",
  "subscription_change_pending",
  "unchanged",
  "selection_expired",
  "invalid_selection",
  "unsupported_subscription",
  "unauthorized",
  "no_subscription",
  "invalid_origin",
  "invalid_return_url",
  "plan_not_configured",
  "existing_subscription",
  "no_checkout_url",
  "payment_synchronizing",
  "checkout_selection_changed",
  "subscription_inactive",
  "seat_limit",
]);

const BILLING_CABINET_ERROR_KEY: Record<string, string> = {
  Unauthorized: "unauthorized",
  unauthorized: "unauthorized",
  "Authentication required": "unauthorized",
  "User has no tenant membership": "unauthorized",
  "Insufficient rights": "owner_required",
  "Tenant required": "unauthorized",
  "Tenant context required": "unauthorized",
  "Workspace required": "unauthorized",
  "Unable to create workspace": "billing_unavailable",
  "Invalid origin": "invalid_origin",
  invalid_origin: "invalid_origin",
  "Invalid return URL": "invalid_return_url",
  "success_url and cancel_url required": "invalid_return_url",
  service_unavailable: "billing_unavailable",
  "Billing not configured": "billing_unavailable",
  "STRIPE_PRICE_ID not set": "plan_not_configured",
  "AI overage price is not configured": "plan_not_configured",
  "Manage the existing subscription in billing": "existing_subscription",
  "No checkout URL": "no_checkout_url",
  "Payment is being synchronized; open billing": "payment_synchronizing",
  "Checkout selection changed; please retry": "checkout_selection_changed",
  "Checkout storage unavailable": "billing_unavailable",
  "Billing lookup unavailable": "billing_unavailable",
  "Billing storage unavailable": "billing_unavailable",
  "Choose a paid plan first": "no_subscription",
  "Subscription must be active to buy AI packs": "subscription_inactive",
};

const PLAN_PRICE_RE = /^Price for plan_key '.+' is not configured$/;
const SEAT_LIMIT_RE =
  /^Workspace has (\d+) members; selected plan includes (\d+) seats\. Remove members or choose a larger plan\.$/;

/** Map billing cabinet API errors to `billingPage.errors` keys. */
export function mapBillingCabinetError(raw: unknown): string {
  if (typeof raw !== "string" || raw.trim() === "") return "billing_unavailable";
  if (KNOWN_BILLING_ERROR_KEYS.has(raw)) return raw;
  const mapped = BILLING_CABINET_ERROR_KEY[raw];
  if (mapped) return mapped;
  if (PLAN_PRICE_RE.test(raw)) return "plan_not_configured";
  if (SEAT_LIMIT_RE.test(raw)) return "seat_limit";
  return "billing_unavailable";
}
