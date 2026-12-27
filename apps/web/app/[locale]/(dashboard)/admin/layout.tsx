import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/src/features/admin/auth/requireAdmin";
import { bindRequestLocale } from "@/lib/i18n/bind-request-locale";

/**
 * /admin/* is only accessible to users with tenant_members.role in ('owner', 'admin').
 * Otherwise redirect to dashboard root, preserving the current locale.
 */
export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = await bindRequestLocale(params);
  const supabase = await createClient();
  const { allowed } = await requireAdmin(supabase);
  if (!allowed) {
    redirect(`/${locale}/dashboard`);
  }
  return <>{children}</>;
}
