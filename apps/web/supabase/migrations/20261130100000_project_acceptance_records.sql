-- Dubai ACCEPTANCE UX slices T05/T07/T08 (thin, additive, append-only).
--   front_loss                : customer change removed a work front (reason + redistribution note)
--   crew_return_confirmation  : crew return confirmed separately from front loss
--   partial_delivery          : usable / missing / quarantine quantities (quarantine is not issuable)
--   zone_handover             : zone/trade handover (before/after, known exceptions, participants)
-- Internal workspace only: no portal/stakeholder access, no contractor cost fields.
-- NOT applied to live DB from this change; apply via owner-approved migration flow only.

create table if not exists public.project_acceptance_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  kind text not null check (kind in (
    'front_loss',
    'crew_return_confirmation',
    'partial_delivery',
    'zone_handover'
  )),
  payload jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_acceptance_records_project
  on public.project_acceptance_records(project_id, created_at desc);
create index if not exists idx_project_acceptance_records_kind
  on public.project_acceptance_records(project_id, kind, created_at desc);

alter table public.project_acceptance_records enable row level security;

drop policy if exists project_acceptance_records_select_internal on public.project_acceptance_records;
drop policy if exists project_acceptance_records_insert_internal on public.project_acceptance_records;

create policy project_acceptance_records_select_internal on public.project_acceptance_records
  for select
  to authenticated
  using (public.is_internal_tenant_reader_for_tenant(tenant_id));

create policy project_acceptance_records_insert_internal on public.project_acceptance_records
  for insert
  to authenticated
  with check (
    public.is_internal_tenant_writer_for_tenant(tenant_id)
    and public.project_belongs_to_tenant(project_id, tenant_id)
    and (created_by is null or created_by = (select auth.uid()))
  );

-- Append-only: no update/delete policies for authenticated.

comment on table public.project_acceptance_records is
  'Append-only acceptance UX records (T05 front loss/crew return, T07 partial delivery, T08 zone handover). Internal only.';
