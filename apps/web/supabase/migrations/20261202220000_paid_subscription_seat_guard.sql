-- Tenant-scoped billing only. Preserve unbilled/pilot workspaces; paid limits are written by verified webhooks.
create or replace function public.enforce_paid_subscription_seats()
returns trigger
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  capacity integer;
  occupied integer;
  workspace uuid;
begin
  workspace := new.tenant_id;
  if not exists (select 1 from public.billing_customers where tenant_id=workspace and stripe_subscription_id is not null) then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('billing-seats:' || workspace::text, 0));
  if tg_table_name = 'tenant_members' then
    if exists (select 1 from public.tenant_members where tenant_id = workspace and user_id = new.user_id) then return new; end if;
    select max_workers into capacity from public.entitlements where tenant_id = workspace;
  else
    capacity := new.max_workers;
  end if;
  if capacity is null then return new; end if;
  select count(*) into occupied from (
    select user_id from public.tenant_members where tenant_id = workspace
    union select user_id from public.tenants where id = workspace and user_id is not null
  ) people;
  if tg_table_name = 'tenant_members' then
    if not exists (select 1 from public.tenants where id = workspace and user_id = new.user_id) then occupied := occupied + 1; end if;
  end if;
  if occupied > capacity then
    -- Expiry must revoke access even when members remain; never delete participants.
    if tg_table_name = 'entitlements' then
      if new.tier = 'FREE' then return new; end if;
    end if;
    raise exception 'billing_seat_limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_paid_subscription_seats() from public, anon, authenticated;
create trigger tenant_members_paid_seat_guard before insert or update of tenant_id, user_id on public.tenant_members
for each row execute function public.enforce_paid_subscription_seats();
create trigger entitlements_paid_seat_guard before insert or update of max_workers on public.entitlements
for each row execute function public.enforce_paid_subscription_seats();
