-- InfraSetu Supabase schema.
-- Run in Supabase Dashboard → SQL Editor. Safe to run again: it creates missing
-- tables and functions without deleting existing data.

create table if not exists public.users (
  id text primary key,
  name text not null,
  email text not null unique,
  phone text not null default '',
  password_hash text not null,
  role text not null default 'citizen',
  department text,
  title text,
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  token text primary key,
  user_id text not null references public.users(id) on delete cascade,
  created_at bigint not null
);

create table if not exists public.registration_otp_challenges (
  challenge_id text primary key,
  user_id text not null unique,
  name text not null,
  email text not null unique,
  phone text not null default '',
  password_hash text not null,
  otp_hash text not null,
  created_at bigint not null,
  expires_at bigint not null,
  last_sent_at bigint not null,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  resend_count integer not null default 0 check (resend_count >= 0)
);

create table if not exists public.password_reset_otp_challenges (
  challenge_id text primary key,
  user_id text not null unique references public.users(id) on delete cascade,
  otp_hash text not null,
  created_at bigint not null,
  expires_at bigint not null,
  last_sent_at bigint not null,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  resend_count integer not null default 0 check (resend_count >= 0)
);

create table if not exists public.complaints (
  id text primary key,
  status text not null default 'Submitted',
  category text,
  priority text,
  area text,
  department text,
  description_text text,
  reporter_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  doc jsonb not null default '{}'::jsonb
);

-- Keep the searchable/manual description in a regular column as well as in `doc`.
-- Safe for existing installations; existing descriptions are copied without
-- overwriting any value already present in description_text.
alter table public.complaints
  add column if not exists description_text text;

update public.complaints
set description_text = nullif(btrim(doc->>'description'), '')
where description_text is null
  and nullif(btrim(doc->>'description'), '') is not null;

create table if not exists public.notifications (
  id text primary key,
  user_id text not null,
  complaint_id text references public.complaints(id) on delete cascade,
  title text not null default '',
  message text not null default '',
  type text not null default 'info',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.counters (
  year text primary key check (year ~ '^[0-9]{4}$'),
  value bigint not null default 0 check (value >= 0)
);

-- Older projects may already have a counters table without the value column.
-- Add it safely, then seed each year's counter from existing complaint IDs so
-- the next generated ID cannot collide with a report already in the database.
alter table public.counters
  add column if not exists value bigint not null default 0 check (value >= 0);

insert into public.counters as existing (year, value)
select split_part(c.id, '-', 2), max(split_part(c.id, '-', 3)::bigint)
from public.complaints as c
where c.id ~ '^CP-[0-9]{4}-[0-9]+$'
group by split_part(c.id, '-', 2)
on conflict (year) do update
set value = greatest(existing.value, excluded.value);

create index if not exists complaints_created_at_idx on public.complaints (created_at desc);
create index if not exists complaints_reporter_created_idx on public.complaints (reporter_id, created_at desc);
create index if not exists complaints_status_idx on public.complaints (status);
create index if not exists complaints_category_idx on public.complaints (category);
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index if not exists sessions_user_id_idx on public.sessions (user_id);
create index if not exists registration_otp_expires_at_idx on public.registration_otp_challenges (expires_at);
create index if not exists password_reset_otp_expires_at_idx on public.password_reset_otp_challenges (expires_at);

create or replace function public.next_complaint_number(p_year text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  next_value bigint;
begin
  if p_year is null or p_year !~ '^[0-9]{4}$' then
    raise exception 'Invalid complaint ID year';
  end if;

  insert into public.counters as existing (year, value)
  values (p_year, 1)
  on conflict (year) do update set value = existing.value + 1
  returning value into next_value;

  return next_value;
end;
$$;

create or replace function public.complete_password_reset(
  p_challenge_id text,
  p_attempt_count integer,
  p_now bigint,
  p_password_hash text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  reset_user_id text;
begin
  if coalesce(p_password_hash, '') = '' then
    return false;
  end if;

  select user_id into reset_user_id
  from public.password_reset_otp_challenges
  where challenge_id = p_challenge_id
    and attempt_count = p_attempt_count
    and expires_at > p_now
  for update;

  if reset_user_id is null then
    return false;
  end if;

  update public.users set password_hash = p_password_hash where id = reset_user_id;
  if not found then
    return false;
  end if;

  delete from public.password_reset_otp_challenges where challenge_id = p_challenge_id;
  delete from public.sessions where user_id = reset_user_id;
  return true;
end;
$$;

create or replace function public.complete_registration_otp(
  p_email text,
  p_attempt_count integer,
  p_now bigint
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  pending_registration record;
begin
  select * into pending_registration
  from public.registration_otp_challenges
  where email = lower(trim(p_email))
    and attempt_count = p_attempt_count
    and expires_at > p_now
  for update;

  if not found then
    return null;
  end if;

  insert into public.users (id, name, email, phone, password_hash, role, title)
  values (
    pending_registration.user_id,
    pending_registration.name,
    pending_registration.email,
    pending_registration.phone,
    pending_registration.password_hash,
    'citizen',
    'Resident'
  )
  on conflict (email) do nothing;

  if not found then
    delete from public.registration_otp_challenges where email = pending_registration.email;
    return null;
  end if;

  delete from public.registration_otp_challenges where email = pending_registration.email;
  return pending_registration.user_id;
end;
$$;

alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.registration_otp_challenges enable row level security;
alter table public.password_reset_otp_challenges enable row level security;
alter table public.complaints enable row level security;
alter table public.notifications enable row level security;
alter table public.counters enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on public.users, public.sessions, public.complaints,
  public.registration_otp_challenges, public.password_reset_otp_challenges, public.notifications, public.counters to service_role;
revoke all on function public.next_complaint_number(text) from public;
grant execute on function public.next_complaint_number(text) to service_role;
revoke all on function public.complete_password_reset(text, integer, bigint, text) from public;
grant execute on function public.complete_password_reset(text, integer, bigint, text) to service_role;
revoke all on function public.complete_registration_otp(text, integer, bigint) from public;
grant execute on function public.complete_registration_otp(text, integer, bigint) to service_role;

-- Ask PostgREST to refresh its table/function cache after applying the schema.
notify pgrst, 'reload schema';
