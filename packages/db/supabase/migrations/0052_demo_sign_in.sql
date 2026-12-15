-- Demo sign-in (TEMPORARY: remove before launch, S9).
--
-- While the product is a demo, the owner signs in as each role with one tap
-- instead of switching Google accounts. A private link, created in console
-- Settings, unlocks a page on the console that lists one demo account per
-- role. The console then asks Supabase Auth for a one-time token for that
-- account (it holds the service key; the website does not).
--
-- What the database holds:
--   demo_login_gate  one row: the SHA-256 hash of the current link's key
--                    (null = off). The key itself is never stored.
--   demo_logins      the accounts demo sign-in may open, one per role.
-- Nobody reads either table through the API. The link checks are functions
-- for the service role only (the console's server). Settings uses two
-- functions that check for an admin; changes go to the staff audit log.
--
-- Removal at launch: a new migration that drops everything created here.

create table public.demo_login_gate (
  singleton boolean primary key default true check (singleton),
  key_hash text check (key_hash is null or key_hash ~ '^[0-9a-f]{64}$'),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.demo_login_gate default values;

create table public.demo_logins (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{0,31}$'),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 40),
  sort smallint not null default 0
);

-- No policies: the API roles get nothing, and they lose the table grants too.
alter table public.demo_login_gate enable row level security;
alter table public.demo_logins enable row level security;
revoke all on table public.demo_login_gate from anon, authenticated;
revoke all on table public.demo_logins from anon, authenticated;

-- The link checks (service role only) ------------------------------------------------

-- True while demo sign-in is on and this is the current link's hash.
create function public.demo_login_open(p_key_hash text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_key_hash is not null
    and exists (select 1 from demo_login_gate g where g.key_hash = p_key_hash);
$$;

-- The buttons: nothing unless the link is the current one.
create function public.demo_login_accounts(p_key_hash text)
returns table (key text, label text, role public.user_role)
language sql
stable
security definer
set search_path = public
as $$
  select l.key, l.label, p.role
  from demo_logins l
  join profiles p on p.id = l.profile_id
  where public.demo_login_open(p_key_hash)
  order by l.sort, l.key;
$$;

-- Who one button signs in as: the account's sign-in email (from auth.users)
-- and its role. No row unless the link is current and the account is listed.
create function public.demo_login_target(p_key_hash text, p_key text)
returns table (email text, role public.user_role)
language sql
stable
security definer
set search_path = public, auth
as $$
  select u.email::text, p.role
  from demo_logins l
  join profiles p on p.id = l.profile_id
  join auth.users u on u.id = l.profile_id
  where public.demo_login_open(p_key_hash)
    and l.key = p_key;
$$;

-- Lists the one account each role has. A role with no account, or with more
-- than one, is reported and left alone: nobody is guessed. The seeded demo
-- people (seed-demo.ts, ids starting de300000-) are data, not sign-ins.
create function public.demo_login_fill()
returns table (key text, outcome text)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  r record;
  n integer;
  pid uuid;
begin
  for r in
    select * from (values
      ('admin'::public.user_role, 'owner', 'Owner', 10),
      ('agent'::public.user_role, 'agent', 'Agent', 20),
      ('va'::public.user_role, 'va', 'VA', 30),
      ('tc'::public.user_role, 'tc', 'TC', 40),
      ('seller'::public.user_role, 'seller', 'Seller', 50),
      ('buyer'::public.user_role, 'buyer', 'Buyer', 60),
      ('both'::public.user_role, 'both', 'Buyer and seller', 70)
    ) as v (for_role, login_key, login_label, login_sort)
  loop
    select count(*), min(p.id::text)::uuid into n, pid
    from profiles p
    where p.role = r.for_role and p.id::text not like 'de300000-%';

    if n = 1 then
      -- One row per person: an account listed under an earlier role moves.
      delete from demo_logins l where l.profile_id = pid and l.key <> r.login_key;
      insert into demo_logins (key, profile_id, label, sort)
      values (r.login_key, pid, r.login_label, r.login_sort)
      on conflict on constraint demo_logins_pkey
      do update set profile_id = excluded.profile_id, label = excluded.label, sort = excluded.sort;
    end if;

    return query select r.login_key::text, (case when n = 1 then 'listed' when n = 0 then 'none' else 'several' end)::text;
  end loop;
end;
$$;

-- Settings (admins) -----------------------------------------------------------------

-- On or off, since when, and the accounts it covers. Never the hash.
create function public.demo_login_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'on', g.key_hash is not null,
      'since', case when g.key_hash is not null then g.updated_at end,
      'accounts', coalesce((
        select jsonb_agg(jsonb_build_object('key', l.key, 'label', l.label, 'role', p.role) order by l.sort, l.key)
        from demo_logins l
        join profiles p on p.id = l.profile_id
      ), '[]'::jsonb)
    )
    from demo_login_gate g
  );
end;
$$;

-- A hash turns demo sign-in on with that link (replacing any earlier link, so
-- the old one and every device it unlocked stop working). Null turns it off.
create function public.set_demo_login(p_key_hash text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if p_key_hash is not null and p_key_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'bad_key' using errcode = '22023';
  end if;
  update demo_login_gate
  set key_hash = p_key_hash, updated_by = auth.uid(), updated_at = now()
  where singleton;
  insert into staff_audit (actor_id, action, ref_table, detail)
  values (auth.uid(), 'set_demo_login', 'demo_login_gate', jsonb_build_object('on', p_key_hash is not null));
end;
$$;

-- The website (signed-in member) ----------------------------------------------------

-- True while demo sign-in is on and the caller is one of its accounts. The
-- website's token route signs anyone else straight out.
create function public.is_demo_login()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (select 1 from demo_login_gate g where g.key_hash is not null)
    and exists (select 1 from demo_logins l where l.profile_id = auth.uid());
$$;

-- Grants ----------------------------------------------------------------------------

revoke execute on function public.demo_login_open(text) from public, anon, authenticated;
revoke execute on function public.demo_login_accounts(text) from public, anon, authenticated;
revoke execute on function public.demo_login_target(text, text) from public, anon, authenticated;
revoke execute on function public.demo_login_fill() from public, anon, authenticated;
grant execute on function public.demo_login_open(text) to service_role;
grant execute on function public.demo_login_accounts(text) to service_role;
grant execute on function public.demo_login_target(text, text) to service_role;
grant execute on function public.demo_login_fill() to service_role;

revoke execute on function public.demo_login_status() from public, anon;
revoke execute on function public.set_demo_login(text) from public, anon;
revoke execute on function public.is_demo_login() from public, anon;
grant execute on function public.demo_login_status() to authenticated;
grant execute on function public.set_demo_login(text) to authenticated;
grant execute on function public.is_demo_login() to authenticated;
