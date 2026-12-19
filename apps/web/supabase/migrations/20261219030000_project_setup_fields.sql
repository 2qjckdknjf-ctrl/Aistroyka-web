-- Additive project create fields for contractor workspace.
-- Address / client label / setup notes stay internal; customer portal projections
-- continue to expose only project id and name.
-- NOT applied to live DB from this change; apply via owner-approved migration flow only.

alter table public.projects
  add column if not exists address text,
  add column if not exists client_label text,
  add column if not exists setup_notes text;

comment on column public.projects.address is
  'Optional site address captured at project create. Internal workspace field.';
comment on column public.projects.client_label is
  'Optional contractor-facing client label captured at project create. Internal workspace field.';
comment on column public.projects.setup_notes is
  'Optional kickoff notes captured at project create. Internal workspace only; never portal-projected.';
