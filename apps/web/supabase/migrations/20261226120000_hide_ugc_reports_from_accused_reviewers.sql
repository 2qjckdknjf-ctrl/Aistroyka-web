-- UGC reports reuse support_tickets. Tenant owner/admin SELECT was meant for
-- ordinary workspace support visibility. Hide UGC-prefixed tickets from every
-- non-requester so an accused admin cannot read the reporter or accusation
-- through PostgREST. Workspace review uses a service-role API after an
-- owner/admin check that excludes the accused user.

drop policy if exists support_tickets_select_scoped on public.support_tickets;
create policy support_tickets_select_scoped
  on public.support_tickets
  for select
  using (
    requester_user_id = auth.uid()
    or (
      subject not like 'UGC report:%'
      and (
        exists (
          select 1
          from public.tenant_members tm
          where tm.tenant_id = support_tickets.tenant_id
            and tm.user_id = auth.uid()
            and tm.role in ('owner', 'admin')
        )
        or exists (
          select 1
          from public.tenants t
          where t.id = support_tickets.tenant_id
            and t.user_id = auth.uid()
        )
      )
    )
  );

drop policy if exists support_ticket_messages_select_scoped on public.support_ticket_messages;
create policy support_ticket_messages_select_scoped
  on public.support_ticket_messages
  for select
  using (
    exists (
      select 1
      from public.support_tickets t
      where t.id = support_ticket_messages.ticket_id
        and (
          t.requester_user_id = auth.uid()
          or (
            t.subject not like 'UGC report:%'
            and (
              exists (
                select 1
                from public.tenant_members tm
                where tm.tenant_id = t.tenant_id
                  and tm.user_id = auth.uid()
                  and tm.role in ('owner', 'admin')
              )
              or exists (
                select 1
                from public.tenants tenant_owner
                where tenant_owner.id = t.tenant_id
                  and tenant_owner.user_id = auth.uid()
              )
            )
          )
        )
    )
  );
