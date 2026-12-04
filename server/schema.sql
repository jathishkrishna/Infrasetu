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

create table if not exists public.login_otp_challenges (
  challenge_id text primary key,
  user_id text not null unique references public.users(id) on delete cascade,
  expected_role text not null default 'any',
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
  reporter_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  doc jsonb not null default '{}'::jsonb
);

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

create index if not exists complaints_created_at_idx on public.complaints (created_at desc);
create index if not exists complaints_reporter_created_idx on public.complaints (reporter_id, created_at desc);
create index if not exists complaints_status_idx on public.complaints (status);
create index if not exists complaints_category_idx on public.complaints (category);
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index if not exists sessions_user_id_idx on public.sessions (user_id);
create index if not exists login_otp_expires_at_idx on public.login_otp_challenges (expires_at);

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

alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.login_otp_challenges enable row level security;
alter table public.complaints enable row level security;
alter table public.notifications enable row level security;
alter table public.counters enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on public.users, public.sessions, public.complaints,
  public.login_otp_challenges, public.notifications, public.counters to service_role;
revoke all on function public.next_complaint_number(text) from public;
grant execute on function public.next_complaint_number(text) to service_role;

-- Ask PostgREST to refresh its table/function cache after applying the schema.
notify pgrst, 'reload schema';
