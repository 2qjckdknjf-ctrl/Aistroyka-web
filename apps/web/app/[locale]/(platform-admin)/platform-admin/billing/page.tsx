
import { getAdminClient } from "@/lib/supabase/admin";
import { listBillingPilotWorkspacesSummary } from "@/lib/platform/billing-readiness/billing-pilot-ops.service";
import { PlatformBillingPilotClient } from "@/components/platform-admin/PlatformBillingPilotClient";
import { PlatformBillingPilotHeader } from "@/components/platform-admin/PlatformBillingPilotHeader";

export const dynamic = "force-dynamic";

export default async function PlatformAdminBillingPage() {
  const admin = getAdminClient();
  const workspaces = admin ? await listBillingPilotWorkspacesSummary(admin, { limit: 50 }) : [];

  return (
    <>
      <PlatformBillingPilotHeader />
      <PlatformBillingPilotClient initialWorkspaces={workspaces} />
    </>
  );
}
