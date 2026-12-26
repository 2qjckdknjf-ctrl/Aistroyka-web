/**
 * POST /api/v1/billing/checkout-session — create Stripe checkout session (billing_admin).
 * Body: {
 *   success_url, cancel_url,
 *   plan_key?: starter|team|business,
 *   billing_cycle?: monthly|annual,
 *   price_id?,
 *   ensure_workspace?: boolean,
 *   customer_email?
 * }
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import {
  getTenantContextFromRequest,
  requireTenant,
  TenantRequiredError,
  authorize,
} from "@/lib/tenant";
import { createCheckoutSession, isStripeConfigured } from "@/lib/platform/billing";
import { createAiOverageCheckoutSession, resolveAiOveragePriceId } from "@/lib/platform/billing/ai-overage";
import { BILLING_503_BODY } from "@/lib/platform/billing/billing-responses";
import { emitAudit } from "@/lib/observability/audit.service";
import { createTenantAndOwnerMembershipForCurrentUser } from "@/lib/api/engine";
import {
  stripePriceEnvKey,
  type BillingCyclePublic,
  type CommercialPackageId,
} from "@/lib/platform/billing/commercial-packages";

export const dynamic = "force-dynamic";

const PLAN_KEY_TO_CODE: Record<string, CommercialPackageId> = {
  starter: "starter",
  team: "team",
  business: "business",
  // legacy aliases
  pro: "team",
  client_personal: "starter",
  team_contractor: "team",
  business_operations: "business",
};

const PACKAGE_TO_PLAN_CODE = {
  starter: "client_personal",
  team: "team_contractor",
  business: "business_operations",
} as const;

function resolvePriceIdFromRequestBody(body: Record<string, unknown>): {
  priceId?: string;
  requestedPlanKey?: string;
  planEnvMissing?: boolean;
  planCode?: string;
  billingCycle?: BillingCyclePublic;
  kind?: "plan" | "ai_overage";
} {
  // Only server-owned package prices may be purchased through this route.
  if (body.price_id != null) return { requestedPlanKey: "invalid", planEnvMissing: true };

  if (typeof body.plan_key !== "string") return { requestedPlanKey: "invalid", planEnvMissing: true };
  const rawKey = body.plan_key.trim().toLowerCase();
  if (rawKey === "ai_overage_100" || rawKey === "ai_overage") {
    const priceId = resolveAiOveragePriceId() ?? undefined;
    return {
      priceId,
      requestedPlanKey: "ai_overage_100",
      planEnvMissing: !priceId,
      kind: "ai_overage",
    };
  }
  const packageId = PLAN_KEY_TO_CODE[rawKey];
  if (!packageId || packageId === "enterprise") {
    return { requestedPlanKey: "invalid", planEnvMissing: true };
  }

  const cycleRaw =
    typeof body.billing_cycle === "string" ? body.billing_cycle.trim().toLowerCase() : "monthly";
  if (cycleRaw !== "monthly" && cycleRaw !== "annual") return { requestedPlanKey: "invalid", planEnvMissing: true };
  const billingCycle: BillingCyclePublic = cycleRaw;
  const planCode = PACKAGE_TO_PLAN_CODE[packageId];
  const envKey = stripePriceEnvKey(planCode, billingCycle);
  const envValue = process.env[envKey];
  const legacyEnv =
    packageId === "starter"
      ? process.env.STRIPE_PRICE_STARTER
      : packageId === "business"
        ? process.env.STRIPE_PRICE_BUSINESS
        : process.env.STRIPE_PRICE_ID;
  const priceId =
    (typeof envValue === "string" && envValue.trim().length > 0 ? envValue.trim() : undefined) ??
    (billingCycle === "monthly" && typeof legacyEnv === "string" && legacyEnv.trim().length > 0 ? legacyEnv.trim() : undefined);

  return {
    priceId,
    requestedPlanKey: packageId,
    planEnvMissing: !priceId,
    planCode,
    billingCycle,
    kind: "plan",
  };
}

export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  if (request.headers.get("origin") !== origin) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const supabase = await createClient();
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const ensureWorkspace = body.ensure_workspace === true;

  let ctx = await getTenantContextFromRequest(request);
  try {
    requireTenant(ctx);
  } catch (e) {
    if (e instanceof TenantRequiredError && ensureWorkspace && ctx.userId) {
      try {
        const createdId = await createTenantAndOwnerMembershipForCurrentUser(supabase, {
          name: "Workspace",
        });
        if (!createdId) {
          return NextResponse.json({ error: "Unable to create workspace" }, { status: 400 });
        }
        if (!ctx.userId) {
          return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        ctx = {
          tenantId: createdId,
          userId: ctx.userId,
          role: "owner",
          subscriptionTier: ctx.subscriptionTier ?? "none",
          clientProfile: ctx.clientProfile,
          traceId: ctx.traceId,
        };
        try {
          requireTenant(ctx);
        } catch {
          return NextResponse.json({ error: "Workspace required" }, { status: 401 });
        }
      } catch {
        return NextResponse.json({ error: "Unable to create workspace" }, { status: 400 });
      }
    } else if (e instanceof TenantRequiredError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    } else {
      throw e;
    }
  }

  if (!authorize(ctx, "billing:admin")) {
    return NextResponse.json({ error: "Insufficient rights" }, { status: 403 });
  }

  const successUrl = typeof body.success_url === "string" ? body.success_url.trim() : "";
  const cancelUrl = typeof body.cancel_url === "string" ? body.cancel_url.trim() : "";
  if (!successUrl || !cancelUrl) {
    return NextResponse.json({ error: "success_url and cancel_url required" }, { status: 400 });
  }

  try {
    if ([successUrl, cancelUrl].some(value => new URL(value).origin !== origin)) {
      return NextResponse.json({ error: "Invalid return URL" }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid return URL" }, { status: 400 });
  }
  const priceInput = resolvePriceIdFromRequestBody(body);
  if (priceInput.requestedPlanKey && priceInput.planEnvMissing) {
    return NextResponse.json(
      {
        error: `Price for plan_key '${priceInput.requestedPlanKey}' is not configured`,
      },
      { status: 400 }
    );
  }
  const priceId = priceInput.priceId;
  const admin = getAdminClient();
  if (!admin || !isStripeConfigured()) {
    return NextResponse.json(BILLING_503_BODY, { status: 503 });
  }

  let result;
  try {
    if (priceInput.kind === "ai_overage") {
      result = await createAiOverageCheckoutSession(admin, {
        tenantId: ctx.tenantId,
        successUrl,
        cancelUrl,
        customerEmail: typeof body.customer_email === "string" ? body.customer_email : undefined,
        payerUserId: ctx.userId,
      });
    } else {
      result = await createCheckoutSession(admin, {
        tenantId: ctx.tenantId,
        successUrl,
        cancelUrl,
        priceId,
        customerEmail: typeof body.customer_email === "string" ? body.customer_email : undefined,
        metadata: {
          plan_code: priceInput.planCode ?? "",
          billing_cycle: priceInput.billingCycle ?? "monthly",
          payer_user_id: ctx.userId,
        },
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (
      message === "Payment is being synchronized; open billing" ||
      message === "Checkout selection changed; please retry"
    ) {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    if (message === "Checkout storage unavailable") {
      return NextResponse.json({ error: message }, { status: 503 });
    }
    return NextResponse.json(BILLING_503_BODY, { status: 503 });
  }
  if (result.error && !result.url) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  await emitAudit(admin, {
    tenant_id: ctx.tenantId,
    user_id: ctx.userId,
    action: "checkout_session_create",
    resource_type: "billing",
    resource_id: "",
    details: {
      has_url: !!result.url,
      plan_key: priceInput.requestedPlanKey ?? null,
      billing_cycle: priceInput.billingCycle ?? null,
    },
  });
  return NextResponse.json({ url: result.url });
}
