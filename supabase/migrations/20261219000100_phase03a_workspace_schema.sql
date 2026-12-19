-- Phase 03A, 1/2. Apply after all three Phase 02 migrations.
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  description text check (char_length(description) <= 500),
  template_key text not null default 'general' check (template_key in ('general','hiking','kepanitiaan','travel','shared_living','custom')),
  icon text not null default 'compass' check (char_length(icon) between 1 and 40),
  cover_path text,
  currency text not null default 'IDR' check (currency = 'IDR'),
  timezone text not null default 'Asia/Jakarta' check (public.phase02_valid_timezone(timezone)),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  financial_locked_at timestamptz,
  archived_at timestamptz,
  deleted_at timestamptz,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index workspaces_owner_idx on public.workspaces(owner_id);
create index workspaces_active_idx on public.workspaces(archived_at) where deleted_at is null;

create table public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  role text not null default 'member' check (role in ('owner','admin','member','viewer')),
  status text not null default 'active' check (status in ('active','removed','left')),
  invited_by uuid,
  joined_at timestamptz not null default now(),
  left_or_removed_at timestamptz,
  version integer not null default 1 check (version > 0),
  updated_at timestamptz not null default now(),
  constraint workspace_member_status_time check ((status = 'active') = (left_or_removed_at is null)),
  constraint workspace_member_owner_active check (role <> 'owner' or status = 'active'),
  unique (workspace_id, user_id),
  unique (workspace_id, id),
  constraint workspace_member_inviter_fk foreign key (workspace_id, invited_by)
    references public.workspace_members(workspace_id, id) on delete restrict
);
create unique index workspace_single_owner_idx on public.workspace_members(workspace_id) where role = 'owner' and status = 'active';
create index workspace_members_user_status_idx on public.workspace_members(user_id, status);
create index workspace_members_workspace_status_idx on public.workspace_members(workspace_id, status);
alter table public.workspaces add constraint workspace_owner_member_fk
  foreign key (id, owner_id) references public.workspace_members(workspace_id, user_id)
  on delete no action deferrable initially deferred;

-- Deferred ownership assertion permits the create/transfer RPCs to update both tables atomically.
create function public.phase03a_assert_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ws_id uuid;
begin
  if tg_table_name = 'workspaces' then
    ws_id := case when tg_op = 'DELETE' then old.id else new.id end;
  else
    ws_id := case when tg_op = 'DELETE' then old.workspace_id else new.workspace_id end;
  end if;
  if exists (select 1 from public.workspaces w where w.id = ws_id
    and (select count(*) from public.workspace_members m where m.workspace_id = ws_id and m.role = 'owner' and m.status = 'active') <> 1)
    or exists (select 1 from public.workspaces w where w.id = ws_id and not exists
      (select 1 from public.workspace_members m where m.workspace_id = ws_id and m.user_id = w.owner_id and m.role = 'owner' and m.status = 'active')) then
    raise exception 'workspace requires exactly one matching active owner' using errcode = '23514';
  end if;
  return null;
end; $$;
revoke all on function public.phase03a_assert_owner() from public, anon, authenticated;
create constraint trigger workspace_owner_assert after insert or update on public.workspaces
  deferrable initially deferred for each row execute function public.phase03a_assert_owner();
create constraint trigger workspace_member_owner_assert after insert or update or delete on public.workspace_members
  deferrable initially deferred for each row execute function public.phase03a_assert_owner();

create table public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  room_code_hash text check (room_code_hash is null or room_code_hash ~ '^[0-9a-f]{64}$'),
  role text not null default 'member' check (role in ('member','viewer')),
  max_uses integer check (max_uses > 0),
  use_count integer not null default 0 check (use_count >= 0),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  constraint workspace_invites_use_limit check (max_uses is null or use_count <= max_uses),
  constraint workspace_invites_expiry check (expires_at > created_at),
  constraint workspace_invites_creator_fk foreign key (workspace_id, created_by)
    references public.workspace_members(workspace_id, id) on delete restrict
);
create unique index workspace_invites_room_code_idx on public.workspace_invites(room_code_hash)
  where room_code_hash is not null and revoked_at is null;
create index workspace_invites_workspace_expiry_idx on public.workspace_invites(workspace_id, expires_at);

create table public.workspace_modules (
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  module_key text not null check (module_key in ('board','logistics','finance','budget','calendar','notes','files')),
  is_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, module_key),
  constraint workspace_modules_phase03a_disabled check (is_enabled = false)
);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;
alter table public.workspace_modules enable row level security;
revoke all on public.workspaces, public.workspace_members, public.workspace_invites, public.workspace_modules from anon, authenticated;
grant select on public.workspaces, public.workspace_members, public.workspace_invites, public.workspace_modules to authenticated;
grant all on public.workspaces, public.workspace_members, public.workspace_invites, public.workspace_modules to service_role;
-- Mutations use trusted RPCs; no client table INSERT/UPDATE/DELETE grants.
