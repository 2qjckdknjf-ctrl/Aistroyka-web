import { redirect } from "next/navigation";
import { createClient, getSessionUser } from "@/lib/supabase/server";
import { SubscriptionCabinetClient } from "@/components/billing/SubscriptionCabinetClient";

// Recovery must remain available when a subscription expires or a renewal fails.
export default async function BillingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await getSessionUser(await createClient());
  if (!user) redirect(`/${locale}/login?next=/${locale}/billing`);
  return <SubscriptionCabinetClient />;
}
