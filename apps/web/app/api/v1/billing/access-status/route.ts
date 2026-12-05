/**
 * GET /api/v1/billing/access-status
 * Mobile + web bootstrap: whether the current user may enter the product.
 * No free access — unpaid users get choosePlanUrl to the website.
 */

import { NextResponse } from "next/server";
import { createClientFromRequest, getSessionUser, ServiceRoleForbiddenError } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getActiveSubscriptionStateForUser } from "@/lib/platform/billing/subscription-gate";
import { routing } from "@/i18n/routing";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Native apps send Authorization: Bearer and do not share the website cookie jar.
  let supabase: Awaited<ReturnType<typeof createClientFromRequest>>;
  try {
    supabase = await createClientFromRequest(request);
  } catch (error) {
    if (error instanceof ServiceRoleForbiddenError) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    throw error;
  }
  const user = await getSessionUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const localeParam = url.searchParams.get("locale")?.trim();
  const locale =
    localeParam && (routing.locales as readonly string[]).includes(localeParam)
      ? localeParam
      : routing.defaultLocale;

  const admin = getAdminClient() ?? supabase;
  const state = await getActiveSubscriptionStateForUser(admin, user.id);
  const allowed = state.hasDashboardAccess;
  const appOrigin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://aistroyka.ai";

  return NextResponse.json({
    allowed,
    reason: allowed
      ? state.hasActiveSubscription
        ? "paid_subscription"
        : state.inBillingPilotCohort
          ? "pilot_cohort"
          : "access_granted"
      : state.tenantId
        ? "subscription_required"
        : "plan_required",
    tenantId: state.tenantId,
    billingStatus: state.billingStatus,
    tier: state.tier,
    // Native apps open these in the system browser (no shared cookies with Bearer).
    // Unpaid users with an account must hit login→subscribe; cold installs use register.
    choosePlanUrl: state.tenantId
      ? `${appOrigin}/${locale}/login?next=${encodeURIComponent(`/${locale}/subscribe`)}`
      : `${appOrigin}/${locale}/register?next=/subscribe`,
    registerUrl: `${appOrigin}/${locale}/register?next=/subscribe`,
  });
}
