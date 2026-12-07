-- One Google calendar per deal (per-deal calendars PR 1b; owner answers
-- 2026-12-01). Each real deal gets its own calendar in the team calendar's
-- Google account, named after the property and shared with every staff
-- member, holding the deal's key dates, every task (Graphite once done) and
-- the deal's appointments. The "Vabrato" calendar (0045) keeps only
-- appointments that aren't on a deal.
--
--   * deal_calendars: which Google calendar each deal has, and who it's shared
--     with. Server only (RLS on, no policies), like team_calendar. No foreign
--     key to deals on purpose: when a deal is deleted, the row stays until the
--     server has deleted the calendar in Google.
--   * deal_calendar_events: what we put on each one, so a sync updates or
--     removes exactly those. Staff with access to the deal read it.
--   * profiles.google_calendar_email: the Google account each staff member
--     uses (vabrato.com mail is Microsoft 365, so it may differ from their
--     email). Calendars are shared with it, or with their email if it's empty.
--   * deal_calendar_name(deal): the calendar's name for the deal page.

create table public.deal_calendars (
  deal_id uuid primary key,
  google_calendar_id text not null check (char_length(google_calendar_id) between 1 and 1024),
  name text not null check (char_length(name) between 1 and 200),
  shared_with text[] not null default '{}' check (cardinality(shared_with) <= 200),
  created_at timestamptz not null default now(),
  last_synced_at timestamptz
);

alter table public.deal_calendars enable row level security;
-- No policies on purpose: only the service role reads or writes this table.
revoke all on public.deal_calendars from anon, authenticated;

create table public.deal_calendar_events (
  source_key text primary key check (source_key ~ '^(appt:[0-9a-f-]{36}|task:[0-9a-f-]{36}|deal:[0-9a-f-]{36}:(accept|coe|rentback|cr:[a-z_]{1,40}))$'),
  deal_id uuid not null,
  google_event_id text not null check (char_length(google_event_id) between 1 and 1024),
  content_hash text not null check (char_length(content_hash) = 64),
  updated_at timestamptz not null default now()
);

create index deal_calendar_events_deal_idx on public.deal_calendar_events (deal_id);

alter table public.deal_calendar_events enable row level security;
create policy "deal_calendar_events: staff with deal access read"
  on public.deal_calendar_events for select to authenticated
  using (public.is_staff() and public.has_deal_access(deal_id));
revoke all on public.deal_calendar_events from anon, authenticated;
grant select on public.deal_calendar_events to authenticated;

-- The deal's calendar name, for staff with access to the deal. Never the calendar's id.
create function public.deal_calendar_name(p_deal uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select c.name from deal_calendars c
  where c.deal_id = p_deal and public.is_staff() and public.has_deal_access(p_deal);
$$;

revoke all on function public.deal_calendar_name(uuid) from public, anon;
grant execute on function public.deal_calendar_name(uuid) to authenticated;

-- Each staff member's Google account ---------------------------------------------------------------

alter table public.profiles
  add column google_calendar_email text check (
    google_calendar_email is null
    or (char_length(google_calendar_email) <= 254 and google_calendar_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
  );

-- Sets the Google account a staff member's deal calendars are shared with: their own, or anyone's
-- for an admin. Empty clears it (their email is used). Lower-cased.
create function public.set_google_calendar_email(p_profile uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
begin
  if not public.is_staff() or (p_profile <> auth.uid() and not public.is_admin()) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from profiles where id = p_profile and role in ('admin', 'agent', 'va', 'tc')) then
    raise exception 'not_staff' using errcode = '22023';
  end if;
  update profiles set google_calendar_email = v_email where id = p_profile;
end;
$$;

revoke all on function public.set_google_calendar_email(uuid, text) from public, anon;
grant execute on function public.set_google_calendar_email(uuid, text) to authenticated;

-- For Settings: how many deal calendars there are, and whether the team calendar's connection may
-- share them (it was made with the sharing permission). Staff only; never ids or tokens.
create function public.deal_calendars_status()
returns table (calendars int, sharing_ready boolean)
language sql
stable
security definer
set search_path = public
as $$
  select
    (select count(*)::int from deal_calendars),
    coalesce((select 'https://www.googleapis.com/auth/calendar.acls' = any (t.scopes) from team_calendar t), false)
  where public.is_staff();
$$;

revoke all on function public.deal_calendars_status() from public, anon;
grant execute on function public.deal_calendars_status() to authenticated;
