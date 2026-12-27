/**
 * POST /api/auth/login — server login that sets session cookies.
 * Body: { email, password, traceId? }.
 * Response: { ok: true } or { ok: false, message: string }; on success, Set-Cookie with sb-*.
 * No password in logs. For Cloudflare/OpenNext: route handler guarantees Set-Cookie on response.
 */

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseEnv, getPublicConfig } from "@/lib/config";
import { getOrCreateTraceId, logStructured } from "@/lib/observability";
import { getAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/platform/rate-limit/rate-limit.service";
import { recordLoginSuccess } from "@/lib/growth/product-events";
import { localizeLoginApiMessage, resolveLoginLocale } from "@/lib/i18n/login-api-errors";

type CookieToSet = { name: string; value: string; options?: Record<string, unknown> };

const SIGN_IN_TIMEOUT_MS = 25_000;

export const dynamic = "force-dynamic";

function withTimeout<T>(promise: Promise<T>, ms: number, traceId: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Login timed out after ${ms}ms`)), ms)
    ),
  ]);
}

export async function POST(request: NextRequest) {
  const traceId = getOrCreateTraceId(request);
  const startMs = Date.now();
  const locale = resolveLoginLocale(request);

  const admin = getAdminClient();
  if (admin) {
    try {
      const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip") ?? "unknown";
      const result = await withTimeout(
        checkRateLimit(admin, { tenantId: null, ip, endpoint: "/api/auth/login" }),
        5_000,
        traceId
      );
      if (result.limited) {
        return NextResponse.json(
          { ok: false, message: localizeLoginApiMessage(result.message, locale) },
          { status: 429 }
        );
      }
    } catch {
      logStructured({ event: "rate_limit_unavailable", endpoint: "/api/auth/login", tenant_id: null, request_id: traceId });
    }
  }

  if (!hasSupabaseEnv()) {
    const { getServerConfig } = await import("@/lib/config/server");
    if (getServerConfig().NODE_ENV === "development") {
      console.error("[login] env missing", { traceId, step: "env_check", status: "error", code: "missing_env" });
    }
    return NextResponse.json(
      { ok: false, message: localizeLoginApiMessage("Supabase env missing. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.", locale) },
      { status: 503 }
    );
  }

  let body: { email?: string; password?: string; traceId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: localizeLoginApiMessage("Invalid JSON body.", locale) },
      { status: 400 }
    );
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const clientTraceId = typeof body.traceId === "string" ? body.traceId : traceId;

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, message: localizeLoginApiMessage("Email and password are required.", locale) },
      { status: 400 }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  const cookiesToSet: CookieToSet[] = [];
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookies: CookieToSet[]) {
        cookies.forEach((c) => cookiesToSet.push(c));
      },
    },
  });

  let data: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>["data"];
  let error: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>["error"];
  try {
    const result = await withTimeout(
      supabase.auth.signInWithPassword({ email, password }),
      SIGN_IN_TIMEOUT_MS,
      traceId
    );
    data = result.data;
    error = result.error;
  } catch (timeoutErr) {
    const msg = timeoutErr instanceof Error ? timeoutErr.message : "Request timed out.";
    logStructured({ event: "auth_login", traceId, route: "/api/auth/login", status: 408, duration_ms: Date.now() - startMs, error_type: "timeout" });
    return NextResponse.json({ ok: false, message: localizeLoginApiMessage(msg, locale) }, { status: 408 });
  }

  if (error) {
    const { getServerConfig } = await import("@/lib/config/server");
    if (getServerConfig().NODE_ENV === "development") {
      console.error("[login] auth error", {
        traceId: clientTraceId,
        step: "signIn",
        status: "error",
        code: "auth",
        message: error.message,
      });
    }
    logStructured({ event: "auth_login", traceId, route: "/api/auth/login", status: 401, duration_ms: Date.now() - startMs, error_type: "auth" });
    return NextResponse.json(
      { ok: false, message: localizeLoginApiMessage(error.message, locale) },
      { status: 401 }
    );
  }

  const { getServerConfig } = await import("@/lib/config/server");
  if (getServerConfig().NODE_ENV === "development") {
    console.error("[login] signIn success", { traceId: clientTraceId, step: "signIn", status: "ok" });
  }

  logStructured({ event: "auth_login", traceId, route: "/api/auth/login", status: 200, duration_ms: Date.now() - startMs });
  const userId = data.user?.id;
  if (userId) {
    await recordLoginSuccess(supabase, userId, request.headers.get("x-client"), admin);
  }
  const response = NextResponse.json({ ok: true });
  cookiesToSet.forEach((c) => {
    response.cookies.set(c.name, c.value, (c.options as Record<string, unknown>) ?? {});
  });
  return response;
}
