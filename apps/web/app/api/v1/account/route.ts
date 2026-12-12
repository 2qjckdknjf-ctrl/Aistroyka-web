/**
 * DELETE /api/v1/account — delete the signed-in user's own auth account.
 * The user id always comes from the session. A user id in the body is ignored.
 */

import { NextResponse } from "next/server";
import { getTenantContextFromRequest } from "@/lib/tenant";
import { getAdminClient } from "@/lib/supabase/admin";
import { apiError } from "@/lib/api-gateway/api-response";
import { accountDeletionDeps, type AccountDeletionAdmin } from "@/lib/platform/account/account-deletion.admin";
import { deleteOwnAccount } from "@/lib/platform/account/delete-own-account";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  const ctx = await getTenantContextFromRequest(request);
  if (!ctx.userId) {
    return NextResponse.json(apiError("auth_required", "Sign in is required."), { status: 401 });
  }

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const confirm =
    body && typeof body === "object" && "confirm" in body ? (body as { confirm?: unknown }).confirm : null;
  if (confirm !== "DELETE") {
    return NextResponse.json(apiError("confirmation_required", "Confirm account deletion."), { status: 400 });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json(apiError("account_deletion_unavailable", "Account deletion is unavailable."), {
      status: 503,
    });
  }

  let result;
  try {
    result = await deleteOwnAccount(ctx.userId, accountDeletionDeps(admin as unknown as AccountDeletionAdmin));
  } catch {
    return NextResponse.json(apiError("account_deletion_unavailable", "Account deletion is unavailable."), {
      status: 503,
    });
  }
  if (!result.ok) {
    const message =
      result.code === "account_deletion_blocked"
        ? "Account deletion could not be completed."
        : "Account deletion is unavailable.";
    return NextResponse.json(apiError(result.code, message), { status: result.status });
  }

  return NextResponse.json({ data: { deleted: true } });
}
