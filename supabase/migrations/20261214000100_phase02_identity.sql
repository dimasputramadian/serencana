-- Phase 02 identity domain. Apply to an isolated development project first.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  avatar_path text,
  app_role text not null default 'user' check (app_role in ('user','admin','super_admin')),
  status text not null default 'active' check (status in ('active','suspended','deleted')),
  onboarding_completed_at timestamptz,
  deleted_at timestamptz,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_email_normalized check (email = lower(email)),
  constraint profile_avatar_owner check (avatar_path is null or avatar_path like id::text || '/%')
);
create unique index profiles_active_email_key on public.profiles (lower(email)) where deleted_at is null;

create function public.phase02_valid_timezone(value text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = value);
$$;
revoke all on function public.phase02_valid_timezone(text) from public, anon;
grant execute on function public.phase02_valid_timezone(text) to authenticated;

create table public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  locale text not null default 'id' check (locale in ('id','en')),
  theme text not null default 'system' check (theme in ('light','dark','system')),
  timezone text not null default 'Asia/Jakarta' check (public.phase02_valid_timezone(timezone)),
  sidebar_collapsed boolean not null default false,
  onboarding_step text not null default 'welcome' check (onboarding_step in ('welcome','profile','language','appearance','finish')),
  updated_at timestamptz not null default now()
);

create function public.phase02_set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_table_name = 'profiles' then new.version := old.version + 1; end if;
  return new;
end; $$;
create trigger profiles_updated_at before update on public.profiles for each row execute function public.phase02_set_updated_at();
create trigger user_preferences_updated_at before update on public.user_preferences for each row execute function public.phase02_set_updated_at();
revoke all on function public.phase02_set_updated_at() from public, anon, authenticated;

-- Runs inside the auth.users transaction; failures surface to registration.
-- Role always comes from the database default, never user metadata.
create function public.phase02_initialize_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id,email,full_name)
  values (new.id, lower(new.email), left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),''),120))
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end; $$;
revoke all on function public.phase02_initialize_user() from public, anon, authenticated;
create trigger auth_user_phase02_initialize after insert on auth.users
for each row execute function public.phase02_initialize_user();

-- Auth email updates are mirrored without trusting editable metadata.
create function public.phase02_sync_auth_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = lower(new.email) where id = new.id;
  end if;
  return new;
end; $$;
revoke all on function public.phase02_sync_auth_email() from public, anon, authenticated;
create trigger auth_user_phase02_email after update of email on auth.users
for each row execute function public.phase02_sync_auth_email();

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
revoke all on public.profiles, public.user_preferences from anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.profiles, public.user_preferences to authenticated;
grant update (full_name, avatar_path, onboarding_completed_at) on public.profiles to authenticated;
grant update (locale, theme, timezone, sidebar_collapsed, onboarding_step) on public.user_preferences to authenticated;

create policy profiles_own_read on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_own_update on public.profiles for update to authenticated
using ((select auth.uid()) = id and status = 'active')
with check ((select auth.uid()) = id and status = 'active');
create policy preferences_own_read on public.user_preferences for select to authenticated using ((select auth.uid()) = user_id);
create policy preferences_own_update on public.user_preferences for update to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Recovery for pre-existing auth users: execute manually as privileged operator
-- after reviewing missing rows. This function is intentionally not client-callable.
create function public.phase02_backfill_identity() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id,email,full_name)
  select id,lower(email),left(coalesce(nullif(trim(raw_user_meta_data->>'full_name'),''),''),120)
  from auth.users where email is not null on conflict (id) do nothing;
  insert into public.user_preferences (user_id)
  select id from public.profiles on conflict (user_id) do nothing;
end; $$;
revoke all on function public.phase02_backfill_identity() from public, anon, authenticated;
