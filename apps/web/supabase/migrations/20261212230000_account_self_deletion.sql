-- Self-service account deletion for App Store guideline 5.1.1(v).
-- Service role only. Does not run until an authenticated user confirms DELETE.
-- Construction rows that cannot drop their actor stay, attributed to a banned tombstone user.
-- Nullable restrict/no-action references are cleared. Cascade and set-null foreign keys are left to the delete.

create table if not exists public.account_deletion_tombstones (
  singleton smallint primary key default 1 check (singleton = 1),
  user_id uuid not null,
  created_at timestamptz not null default now()
);

alter table public.account_deletion_tombstones enable row level security;

revoke all on table public.account_deletion_tombstones from public, anon, authenticated;
grant select, insert, update on table public.account_deletion_tombstones to service_role;

create or replace function public.lookup_account_deletion_tombstone()
returns uuid
language sql
security definer
set search_path = auth, public
as $$
  select id
  from auth.users
  where email = 'account-deletion-tombstone@aistroyka.invalid'
  limit 1;
$$;

revoke all on function public.lookup_account_deletion_tombstone() from public, anon, authenticated;
grant execute on function public.lookup_account_deletion_tombstone() to service_role;

create or replace function public.prepare_account_deletion(target_user uuid, tombstone_user uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  ref record;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'account_deletion_forbidden';
  end if;

  if target_user is null or tombstone_user is null then
    raise exception 'account_deletion_invalid';
  end if;

  if target_user = tombstone_user then
    raise exception 'account_deletion_forbidden';
  end if;

  if not exists (select 1 from auth.users where id = target_user) then
    return;
  end if;

  if not exists (select 1 from auth.users where id = tombstone_user) then
    raise exception 'account_deletion_tombstone_missing';
  end if;

  update auth.users
  set banned_until = 'infinity'
  where id = tombstone_user
    and (banned_until is null or banned_until < now());

  for ref in
    select
      n.nspname as schema_name,
      c.relname as table_name,
      a.attname as column_name,
      a.attnotnull as not_null
    from pg_constraint con
    join pg_class c on c.oid = con.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum = con.conkey[1]
    where con.contype = 'f'
      and con.confrelid = 'auth.users'::regclass
      and n.nspname <> 'auth'
      and cardinality(con.conkey) = 1
      and con.confdeltype in ('a', 'r')
  loop
    if ref.not_null then
      execute format(
        'update %I.%I set %I = $1 where %I = $2',
        ref.schema_name,
        ref.table_name,
        ref.column_name,
        ref.column_name
      )
      using tombstone_user, target_user;
    else
      execute format(
        'update %I.%I set %I = null where %I = $1',
        ref.schema_name,
        ref.table_name,
        ref.column_name,
        ref.column_name
      )
      using target_user;
    end if;
  end loop;

  delete from auth.users where id = target_user;
end;
$$;

revoke all on function public.prepare_account_deletion(uuid, uuid) from public, anon, authenticated;
grant execute on function public.prepare_account_deletion(uuid, uuid) to service_role;
