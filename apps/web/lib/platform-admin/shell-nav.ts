import { PLATFORM_ADMIN_BASE_PATH } from "./constants";

export type PlatformAdminNavItem = {
  href: string;
  label: string;
  labelKey: "navOverview" | "navBilling" | "navLeads" | "navTesting";
  exact?: boolean;
};

/** Shared platform admin shell navigation (server + client safe). */
export const PLATFORM_ADMIN_SHELL_NAV_ITEMS: readonly PlatformAdminNavItem[] = [
  { href: PLATFORM_ADMIN_BASE_PATH, label: "Overview", labelKey: "navOverview", exact: true },
  { href: `${PLATFORM_ADMIN_BASE_PATH}/billing`, label: "Billing pilot", labelKey: "navBilling" },
  { href: `${PLATFORM_ADMIN_BASE_PATH}/leads`, label: "Contact leads", labelKey: "navLeads" },
  { href: `${PLATFORM_ADMIN_BASE_PATH}/testing`, label: "ROMA Testing", labelKey: "navTesting" },
] as const;
