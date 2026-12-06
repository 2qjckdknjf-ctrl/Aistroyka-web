-- Durable per-tenant serialization and retry state for the Stripe/DB operation.
create table public.billing_change_requests (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  revision text not null,
  schedule_id text,
  reserved_seats integer check (reserved_seats >= 0),
  created_at timestamptz not null default now()
);
alter table public.billing_change_requests enable row level security;
revoke all on public.billing_change_requests from anon, authenticated;
grant select, insert, update, delete on public.billing_change_requests to service_role;

-- Backfill null seat capacities for already-paid workspaces before the guard
-- activates. Legacy webhook upserts often stored tier only; limitsFromEntitlements
-- previously filled max_workers at read time. Without this, the trigger would
-- reject every new member until the next subscription event rewrites capacity.
update public.entitlements e
set
  max_workers = case upper(coalesce(e.tier, ''))
    when 'PRO' then 15
    when 'ENTERPRISE' then 200
    when 'FREE' then 2
    else e.max_workers
  end,
  updated_at = now()
where e.max_workers is null
  and exists (
    select 1
    from public.billing_customers bc
    where bc.tenant_id = e.tenant_id
      and bc.stripe_subscription_id is not null
  );

-- Tenant-scoped billing only. Preserve unbilled/pilot workspaces; paid limits are written by verified webhooks.
create or replace function public.enforce_paid_subscription_seats()
returns trigger
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  capacity integer;
  occupied integer;
  reserved integer;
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
  select reserved_seats into reserved from public.billing_change_requests where tenant_id=workspace;
  if reserved is not null then
    capacity := least(capacity, reserved);
    if tg_table_name = 'entitlements' then new.max_workers := capacity; end if;
  end if;
  if capacity is null then
    -- Paid workspaces without a seat limit must fail closed for membership growth.
    if tg_table_name = 'tenant_members' then
      raise exception 'billing_seat_limit' using errcode = 'P0001';
    end if;
    return new;
  end if;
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

-- Persist exact Checkout parameters so simultaneous clicks cannot create two purchases.
create table public.billing_checkout_requests (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  request_id uuid not null,
  params jsonb not null,
  session_id text,
  created_at timestamptz not null default now()
);
alter table public.billing_checkout_requests enable row level security;
revoke all on public.billing_checkout_requests from anon, authenticated;
grant select, insert, update, delete on public.billing_checkout_requests to service_role;

-- One-time AI overage packs (€9 / 100 analyses). Idempotent on Stripe checkout session.
create table public.billing_ai_overage_credits (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  checkout_session_id text not null,
  photos integer not null check (photos > 0),
  stripe_price_id text,
  created_at timestamptz not null default now(),
  unique (checkout_session_id)
);
create index billing_ai_overage_credits_tenant_idx on public.billing_ai_overage_credits (tenant_id);
alter table public.billing_ai_overage_credits enable row level security;
revoke all on public.billing_ai_overage_credits from anon, authenticated;
grant select, insert, update, delete on public.billing_ai_overage_credits to service_role;
-- Tenant members may read their own purchased pack totals for plan-fit surfaces.
grant select on public.billing_ai_overage_credits to authenticated;
create policy billing_ai_overage_credits_tenant_select
  on public.billing_ai_overage_credits
  for select
  to authenticated
  using (
    tenant_id in (select tm.tenant_id from public.tenant_members tm where tm.user_id = auth.uid())
    or tenant_id in (select t.id from public.tenants t where t.user_id = auth.uid())
  );
