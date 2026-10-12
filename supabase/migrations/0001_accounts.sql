-- ScreenLimit: the optional account (src/services/account.ts).
-- Run once in the Supabase SQL editor (docs/ACCOUNTS-SETUP.md, step 5).
--
-- Supabase Auth keeps the e-mail address in auth.users. This table holds the
-- only other thing we keep per account: whether the person ticked "Send me
-- tips and news by e-mail", when, and the app language. Never screen time,
-- apps or anything else from the phone.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  marketing_opt_in boolean not null default false,
  marketing_opt_in_at timestamptz,
  language text check (language in ('en', 'nl')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Row-level security: a signed-in person reads and writes only their own row.
alter table public.profiles enable row level security;

drop policy if exists "own profile: read" on public.profiles;
create policy "own profile: read" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "own profile: create" on public.profiles;
create policy "own profile: create" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "own profile: change" on public.profiles;
create policy "own profile: change" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- No delete policy: the row goes with the account (on delete cascade).

create or replace function public.profiles_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.profiles_touch();

-- "Delete my account" in the app (Google Play requires it in the app). It only
-- ever deletes the caller; the profile row goes with it.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- For the newsletter: who asked for e-mails (run by you in the SQL editor,
-- never by the app). Export the result to Brevo.
--   select u.email, p.language, p.marketing_opt_in_at
--   from public.profiles p join auth.users u on u.id = p.id
--   where p.marketing_opt_in;
