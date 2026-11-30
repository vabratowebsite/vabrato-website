-- Deal team: add a VA, TC or another agent to one deal from the console, so
-- they can open it and upload and share documents for the seller (owner
-- request 2026-11-30: "add to deal", not every deal for everyone).
--
-- Until now only admins, the deal's agent and people in deal_members had a
-- deal, and staff could only be put in deal_members with SQL. From here:
--   * an admin or the deal's own agent adds or removes staff with two
--     audited functions; the person added gets a bell entry;
--   * the deal_members row is what has_deal_access already reads, so the
--     deal, its tasks and its Documents tab (0032) open for them, and nothing
--     else changes;
--   * staff rows can't be written directly any more: the table policy now
--     covers seller rows only (the console's "Give seller access" flow).

-- Who may change a deal's team: admins and the deal's agent.
create function public.can_manage_deal_team(p_deal uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    or exists (select 1 from deals d where d.id = p_deal and d.agent_id = auth.uid() and public.is_staff());
$$;

-- deal_members: staff with deal access manage seller rows only -------------------------------------

drop policy "deal_members: staff with access manage" on public.deal_members;

create policy "deal_members: staff with access add sellers"
  on public.deal_members for insert to authenticated
  with check (public.is_staff() and public.has_deal_access(deal_id) and member_role = 'seller');
create policy "deal_members: staff with access change sellers"
  on public.deal_members for update to authenticated
  using (public.is_staff() and public.has_deal_access(deal_id) and member_role = 'seller')
  with check (public.is_staff() and public.has_deal_access(deal_id) and member_role = 'seller');
create policy "deal_members: staff with access remove sellers"
  on public.deal_members for delete to authenticated
  using (public.is_staff() and public.has_deal_access(deal_id) and member_role = 'seller');

-- The bell entry for the person added --------------------------------------------------------------

alter table public.staff_notifications drop constraint staff_notifications_kind_check;
alter table public.staff_notifications add constraint staff_notifications_kind_check check (kind in (
  'new_lead', 'lead_digest', 'lead_reassigned', 'lead_escalated', 'new_message',
  'delivery_failed', 'delivery_overdue', 'routing_missing', 'sync_alert', 'sync_recovered', 'ai_budget',
  'member_todo', 'member_promo', 'deal_added'));

-- Add and remove ------------------------------------------------------------------------------------

-- Adds an agent, VA or TC to the deal. Their deal_members role follows their
-- staff role (agent → agent). Admins already have every deal, and the deal's
-- agent already has this one, so both are refused.
create function public.add_deal_staff(p_deal uuid, p_profile uuid)
returns public.deal_member_role
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agent uuid;
  v_address text;
  v_role public.user_role;
  v_member public.deal_member_role;
begin
  if not public.can_manage_deal_team(p_deal) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select agent_id, address into v_agent, v_address from deals where id = p_deal;
  select role into v_role from profiles where id = p_profile;
  if v_role = 'admin' then
    raise exception 'has_every_deal' using errcode = '22023';
  end if;
  if v_role is null or v_role not in ('agent', 'va', 'tc') then
    raise exception 'not_staff' using errcode = '22023';
  end if;
  if p_profile = v_agent or exists (select 1 from deal_members where deal_id = p_deal and profile_id = p_profile) then
    raise exception 'already_on_deal' using errcode = '23505';
  end if;

  v_member := case v_role when 'va' then 'va'::public.deal_member_role when 'tc' then 'tc'::public.deal_member_role else 'agent'::public.deal_member_role end;
  insert into deal_members (deal_id, profile_id, member_role) values (p_deal, p_profile, v_member);

  insert into staff_audit (actor_id, action, ref_table, ref_id, detail)
  values (auth.uid(), 'deal_staff_added', 'deals', p_deal::text, jsonb_build_object('profile', p_profile, 'as', v_member));

  if p_profile <> auth.uid() then
    insert into staff_notifications (recipient_id, kind, title, ref_table, ref_id)
    values (p_profile, 'deal_added', left('You were added to ' || coalesce(v_address, 'a deal'), 200), 'deals', p_deal::text);
  end if;

  return v_member;
end;
$$;

-- Removes a staff member's row (never a seller's: that's "Seller access").
-- Files they uploaded stay with the deal.
create function public.remove_deal_staff(p_deal uuid, p_profile uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member public.deal_member_role;
begin
  if not public.can_manage_deal_team(p_deal) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  delete from deal_members
  where deal_id = p_deal and profile_id = p_profile and member_role <> 'seller'
  returning member_role into v_member;
  if v_member is null then
    raise exception 'not_on_deal' using errcode = '22023';
  end if;
  insert into staff_audit (actor_id, action, ref_table, ref_id, detail)
  values (auth.uid(), 'deal_staff_removed', 'deals', p_deal::text, jsonb_build_object('profile', p_profile, 'as', v_member));
end;
$$;

revoke execute on function public.can_manage_deal_team(uuid) from public, anon;
revoke execute on function public.add_deal_staff(uuid, uuid) from public, anon;
revoke execute on function public.remove_deal_staff(uuid, uuid) from public, anon;
grant execute on function public.can_manage_deal_team(uuid) to authenticated;
grant execute on function public.add_deal_staff(uuid, uuid) to authenticated;
grant execute on function public.remove_deal_staff(uuid, uuid) to authenticated;
