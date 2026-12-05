import type { SupabaseClient } from "@supabase/supabase-js";
export type BillingChange = { tenant_id: string; revision: string; schedule_id: string | null; created_at: string };
export async function getBillingChange(db: SupabaseClient, tenantId: string): Promise<BillingChange | null> {
  const r = await db.from("billing_change_requests").select("tenant_id,revision,schedule_id,created_at").eq("tenant_id",tenantId).maybeSingle();
  if (r.error) throw new Error("Billing change storage unavailable");
  return r.data;
}
export async function claimBillingChange(db: SupabaseClient, tenantId: string, revision: string, reservedSeats: number | null): Promise<BillingChange> {
  const r = await db.from("billing_change_requests").upsert({tenant_id:tenantId,revision,reserved_seats:reservedSeats}, {onConflict:"tenant_id",ignoreDuplicates:true});
  if(r.error) throw new Error("Billing change storage unavailable");
  const change = await getBillingChange(db,tenantId);
  if (!change || change.revision !== revision) throw new Error("Another billing change is being processed");
  return change;
}
export async function recordSchedule(db: SupabaseClient, tenantId: string, revision: string, scheduleId: string) {
  const r = await db.from("billing_change_requests").update({schedule_id:scheduleId}).eq("tenant_id",tenantId).eq("revision",revision);
  if(r.error) throw new Error("Billing change storage unavailable");
}
export async function finishBillingChange(db: SupabaseClient, tenantId: string, revision: string) {
  const r = await db.from("billing_change_requests").delete().eq("tenant_id",tenantId).eq("revision",revision);
  if(r.error) throw new Error("Billing change storage unavailable");
}
