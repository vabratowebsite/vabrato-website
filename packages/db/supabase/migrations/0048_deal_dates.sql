-- Changing a deal's dates after it was created (calendar plan PR 1a, owner
-- answers 2026-12-01). Until now nothing could change acceptance, close of
-- escrow, contingency removals, the rent-back or a task's due date once the
-- deal was made.
--
-- The rows themselves are written by the console under the existing RLS
-- policies (staff with deal access already update deals, deal_contingencies
-- and tasks). The new dates are worked out by the schedule engine's rules in
-- packages/lib (deal-dates.ts), which can't run in SQL. What's new here:
--
--   * record_deal_change(): one audited entry per change, written after the
--     rows, and a bell entry for the deal's agent when someone else changed
--     the dates (so a VA or a change in Google Calendar never goes unseen);
--   * the bell kind 'deal_dates_changed'.
--
-- What's stored doesn't change: a new close of escrow is kept as a new
-- days_to_close, so every reader that works COE out with computeCoe() keeps
-- working.

alter table public.staff_notifications drop constraint staff_notifications_kind_check;
alter table public.staff_notifications add constraint staff_notifications_kind_check check (kind in (
  'new_lead', 'lead_digest', 'lead_reassigned', 'lead_escalated', 'new_message',
  'delivery_failed', 'delivery_overdue', 'routing_missing', 'sync_alert', 'sync_recovered', 'ai_budget',
  'member_todo', 'member_promo', 'deal_added', 'deal_dates_changed'));

-- Records one change of a deal's dates or a task's due date. p_detail is the
-- from/to of each date (no money, no names). Staff with access to the deal
-- only; members and signed-out visitors are refused.
create function public.record_deal_change(p_deal uuid, p_action text, p_detail jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agent uuid;
  v_address text;
begin
  if not (public.is_staff() and public.has_deal_access(p_deal)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_action not in ('deal_dates_changed', 'task_date_moved') then
    raise exception 'unknown_action' using errcode = '22023';
  end if;
  if p_detail is null or jsonb_typeof(p_detail) <> 'object' or pg_column_size(p_detail) > 4000 then
    raise exception 'bad_detail' using errcode = '22023';
  end if;
  select agent_id, address into v_agent, v_address from deals where id = p_deal;

  insert into staff_audit (actor_id, action, ref_table, ref_id, detail)
  values (auth.uid(), p_action, 'deals', p_deal::text, p_detail);

  -- The deal's agent hears about date changes someone else made. Task moves stay in the log only.
  if p_action = 'deal_dates_changed' and v_agent is not null and v_agent <> auth.uid() then
    perform public.staff_notify(v_agent, 'deal_dates_changed', 'Dates changed on ' || v_address, 'deals', p_deal::text);
  end if;
end;
$$;

revoke all on function public.record_deal_change(uuid, text, jsonb) from public, anon;
grant execute on function public.record_deal_change(uuid, text, jsonb) to authenticated;
