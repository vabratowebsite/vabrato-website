-- Changes made in Google Calendar come back to the console (per-deal
-- calendars PR 1c; owner answers 2026-12-01: dates moved in Google apply
-- immediately; a task turned Graphite (dark grey) in Google is marked Done).
--
-- Every sync now reads what changed on each deal's calendar first (Google's
-- change feed, with a sync token per calendar), applies it with the same
-- rules as the console, then writes the calendars. Google tells the console
-- when a calendar changes through a push channel per calendar; a 10-minute
-- pg_cron poke is the backstop.
--
--   * deal_calendars: the calendar's sync token and its push channel (id,
--     Google's resource id, a hash of the channel's secret token, when it ends);
--   * team_calendar.pull_requested_at: Google said something changed while a
--     sync was running, so that sync runs once more;
--   * bell kinds for an appointment moved and an event put back;
--   * poke_calendar_pull(): the backstop, on the console's notification URL
--     with its path swapped, using the same vault secrets as 0022.

alter table public.deal_calendars
  add column sync_token text check (sync_token is null or char_length(sync_token) <= 1024),
  add column channel_id text check (channel_id is null or channel_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  add column channel_resource_id text check (channel_resource_id is null or char_length(channel_resource_id) <= 256),
  add column channel_token_hash text check (channel_token_hash is null or channel_token_hash ~ '^[0-9a-f]{64}$'),
  add column channel_expires_at timestamptz;

create unique index deal_calendars_channel_idx on public.deal_calendars (channel_id) where channel_id is not null;

alter table public.team_calendar
  add column pull_requested_at timestamptz;

alter table public.staff_notifications drop constraint staff_notifications_kind_check;
alter table public.staff_notifications add constraint staff_notifications_kind_check check (kind in (
  'new_lead', 'lead_digest', 'lead_reassigned', 'lead_escalated', 'new_message',
  'delivery_failed', 'delivery_overdue', 'routing_missing', 'sync_alert', 'sync_recovered', 'ai_budget',
  'member_todo', 'member_promo', 'deal_added', 'deal_dates_changed', 'appointment_moved', 'calendar_event_restored'));

-- The backstop: ask the console to read Google's changes and sync. Returns false (and does nothing)
-- where pg_net or the vault secrets aren't there, as in local and PGlite runs.
create function public.poke_calendar_pull()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text;
  v_secret text;
  v_bypass text;
  v_headers jsonb;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_net') or to_regclass('vault.decrypted_secrets') is null then
    return false;
  end if;
  -- Only when there's a connected team calendar with deal calendars to read.
  if not exists (select 1 from team_calendar) or not exists (select 1 from deal_calendars) then
    return false;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_url using 'console_process_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_secret using 'console_cron_secret';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_bypass using 'console_bypass_secret';
  if v_url is null or v_secret is null or v_url !~ '/api/notifications/process$' then
    return false;
  end if;
  v_url := regexp_replace(v_url, '/api/notifications/process$', '/api/integrations/google/calendar-pull');
  v_headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json');
  if v_bypass is not null then
    v_headers := v_headers || jsonb_build_object('x-vercel-protection-bypass', v_bypass);
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 5000)' using v_url, '{}'::jsonb, v_headers;
  return true;
exception when others then
  insert into notification_errors (source, detail) values ('calendar_poke', left(sqlerrm, 1000));
  return false;
end;
$$;

revoke all on function public.poke_calendar_pull() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $q$select cron.schedule('vabrato-calendar-pull', '*/10 * * * *', 'select public.poke_calendar_pull()')$q$;
  end if;
end;
$$;
