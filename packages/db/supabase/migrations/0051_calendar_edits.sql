-- Rename and edit from either side (owner answers 2026-12-07: "all three";
-- approved appointments editable by staff who work the lead or the deal).
--
--   * tasks.display_title: a task's own name, set in the console or in Google
--     Calendar. The checklist name (title) stays as it is, because the
--     schedule engine matches tasks to the checklist by it when dates change.
--     Null shows the checklist name.
--   * set_appointment_content(): the one way to change an approved
--     appointment (title, date, start, length, place, who it's with, notes).
--     Staff who work its lead or deal (can_work_draft_target), and the server
--     applying a change made in Google. The confirmation text stays as
--     approved. Until now the draft guard refused any change after approval,
--     which also made appointments moved in Google fail to save (0050); the
--     guard now lets this function through, and nothing else.
--   * record_deal_change() also logs 'task_renamed'.
--   * team_calendar: a sync token and push channel for the "Vabrato"
--     calendar, so its appointments are two-way like the deal calendars.

-- Task names --------------------------------------------------------------------------------------

alter table public.tasks
  add column display_title text check (display_title is null or char_length(btrim(display_title)) between 1 and 200);

create or replace function public.record_deal_change(p_deal uuid, p_action text, p_detail jsonb)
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
  if p_action not in ('deal_dates_changed', 'task_date_moved', 'task_renamed') then
    raise exception 'unknown_action' using errcode = '22023';
  end if;
  if p_detail is null or jsonb_typeof(p_detail) <> 'object' or pg_column_size(p_detail) > 4000 then
    raise exception 'bad_detail' using errcode = '22023';
  end if;
  select agent_id, address into v_agent, v_address from deals where id = p_deal;

  insert into staff_audit (actor_id, action, ref_table, ref_id, detail)
  values (auth.uid(), p_action, 'deals', p_deal::text, p_detail);

  -- The deal's agent hears about date changes someone else made. Task moves and renames stay in the log only.
  if p_action = 'deal_dates_changed' and v_agent is not null and v_agent <> auth.uid() then
    perform public.staff_notify(v_agent, 'deal_dates_changed', 'Dates changed on ' || v_address, 'deals', p_deal::text);
  end if;
end;
$$;

-- Approved appointments ---------------------------------------------------------------------------

-- The draft guard (0031's version), letting set_appointment_content() change an approved
-- appointment's content. Nothing else about an approved or discarded draft can change.
create or replace function public.ai_drafts_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.owner_id is distinct from old.owner_id or new.kind is distinct from old.kind
     or new.lead_id is distinct from old.lead_id or new.deal_id is distinct from old.deal_id
     or new.vendor_id is distinct from old.vendor_id or new.listing_key is distinct from old.listing_key
     or new.cma_id is distinct from old.cma_id or new.created_at is distinct from old.created_at then
    raise exception 'draft_fixed_fields' using errcode = '42501';
  end if;
  if old.status <> 'draft' and (new.subject is distinct from old.subject or new.body is distinct from old.body) then
    raise exception 'draft_closed' using errcode = '42501',
      hint = 'An approved or discarded draft can''t be edited. Write a new one.';
  end if;
  if old.status <> 'draft' and new.content is distinct from old.content
     and not (old.status = 'approved' and old.kind = 'appointment'
              and coalesce(current_setting('vabrato.appointment_edit', true), '') = 'on'
              -- Only inside set_appointment_content() (a definer function), never a signed-in caller's own update.
              and current_user not in ('anon', 'authenticated')) then
    raise exception 'draft_closed' using errcode = '42501',
      hint = 'An approved or discarded draft can''t be edited. Write a new one.';
  end if;
  if new.status is distinct from old.status then
    if old.status <> 'draft' then
      raise exception 'draft_closed' using errcode = '42501';
    end if;
    if new.status = 'approved' then
      new.approved_at := now();
    elsif new.status = 'discarded' then
      new.discarded_at := now();
    end if;
  else
    new.approved_at := old.approved_at;
    new.discarded_at := old.discarded_at;
  end if;
  if new.sent_via is distinct from old.sent_via then
    if new.status <> 'approved' then
      raise exception 'draft_not_approved' using errcode = '42501';
    end if;
    new.used_at := now();
  else
    new.used_at := old.used_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- Changes an approved appointment. p_content holds the fields to change (title, date, start,
-- minutes, location, with, notes); the rest are kept. Signed in: staff who work its lead or deal.
-- No user (only the server can call it that way): a change made in Google Calendar, which the
-- server has already checked. The console checks the wording rules before calling.
create function public.set_appointment_content(p_id uuid, p_content jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row ai_drafts%rowtype;
  v_new jsonb;
  v_key text;
begin
  select * into v_row from ai_drafts where id = p_id and kind = 'appointment' for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if auth.uid() is not null and not (public.is_staff() and public.can_work_draft_target(v_row.lead_id, v_row.deal_id)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_row.status <> 'approved' then
    raise exception 'not_approved' using errcode = '22023';
  end if;
  if p_content is null or jsonb_typeof(p_content) <> 'object' then
    raise exception 'bad_content' using errcode = '22023';
  end if;
  for v_key in select jsonb_object_keys(p_content) loop
    if v_key not in ('title', 'date', 'start', 'minutes', 'location', 'with', 'notes') then
      raise exception 'bad_content' using errcode = '22023';
    end if;
  end loop;
  v_new := coalesce(v_row.content, '{}'::jsonb) || p_content;
  if jsonb_typeof(v_new->'title') <> 'string' or char_length(btrim(v_new->>'title')) not between 1 and 200
     or coalesce(v_new->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$'
     or coalesce(v_new->>'start', '') !~ '^([01]\d|2[0-3]):[0-5]\d$'
     or jsonb_typeof(v_new->'minutes') <> 'number' or (v_new->>'minutes')::numeric not between 5 and 600
     or char_length(coalesce(v_new->>'location', '')) > 300
     or char_length(coalesce(v_new->>'with', '')) > 200
     or char_length(coalesce(v_new->>'notes', '')) > 1000 then
    raise exception 'bad_content' using errcode = '22023';
  end if;
  perform set_config('vabrato.appointment_edit', 'on', true);
  update ai_drafts set content = v_new where id = p_id;
  perform set_config('vabrato.appointment_edit', 'off', true);
  return v_new;
end;
$$;

revoke all on function public.set_appointment_content(uuid, jsonb) from public, anon;
grant execute on function public.set_appointment_content(uuid, jsonb) to authenticated, service_role;

-- The "Vabrato" calendar, two-way ------------------------------------------------------------------

alter table public.team_calendar
  add column sync_token text check (sync_token is null or char_length(sync_token) <= 1024),
  add column channel_id text check (channel_id is null or channel_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  add column channel_resource_id text check (channel_resource_id is null or char_length(channel_resource_id) <= 256),
  add column channel_token_hash text check (channel_token_hash is null or channel_token_hash ~ '^[0-9a-f]{64}$'),
  add column channel_expires_at timestamptz;

-- The backstop pokes whenever a team calendar is connected (0050 waited for a deal calendar).
create or replace function public.poke_calendar_pull()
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
  if not exists (select 1 from team_calendar) then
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
