-- Phase 04, 1 of 2. Existing templates without explicit preferences include Board.
begin;
alter table public.workspace_modules drop constraint workspace_modules_phase03a_disabled;
alter table public.workspace_modules add constraint released_modules check (not is_enabled or module_key='board');
update public.workspace_modules m set is_enabled=true,updated_at=now()
from public.workspaces w where m.workspace_id=w.id and m.module_key='board'
and coalesce('board'=any(w.planned_modules),w.template_key<>'custom') and w.deleted_at is null;

create function public.phase04_module() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='workspaces' then
    update public.workspace_modules set is_enabled=coalesce('board'=any(new.planned_modules),new.template_key<>'custom'),
      updated_at=now() where workspace_id=new.id and module_key='board';
  elsif new.module_key='board' then
    select coalesce('board'=any(w.planned_modules),w.template_key<>'custom') into new.is_enabled
      from public.workspaces w where w.id=new.workspace_id;
  end if;
  return new;
end $$;
revoke all on function public.phase04_module() from public,anon,authenticated;
create trigger board_preference after update of planned_modules on public.workspaces
for each row execute function public.phase04_module();
create trigger board_default before insert on public.workspace_modules
for each row execute function public.phase04_module();

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  name text not null check(char_length(btrim(name)) between 1 and 100),
  version integer not null default 1 check(version>0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(workspace_id,id)
);
create table public.board_columns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null, board_id uuid not null,
  name text not null check(char_length(btrim(name)) between 1 and 80),
  is_completed boolean not null default false,
  position text collate "C" not null check(position ~ '^[0-9A-Za-z]{1,32}$'),
  version integer not null default 1 check(version>0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(workspace_id,id),unique(workspace_id,board_id,id),
  foreign key(workspace_id,board_id) references public.boards(workspace_id,id) on delete restrict
);
create index column_order on public.board_columns(workspace_id,board_id,position,id);
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null, board_id uuid not null,column_id uuid not null,
  title text not null check(char_length(btrim(title)) between 1 and 200),
  description text not null default '' check(char_length(description)<=10000),
  priority smallint not null default 1 check(priority between 0 and 3),
  start_date date, due_date date, check(start_date<=due_date),
  position text collate "C" not null check(position ~ '^[0-9A-Za-z]{1,32}$'),
  created_by uuid not null,updated_by uuid not null,
  version integer not null default 1 check(version>0),
  archived_at timestamptz,deleted_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(workspace_id,id),
  foreign key(workspace_id,board_id,column_id) references public.board_columns(workspace_id,board_id,id) on delete restrict,
  foreign key(workspace_id,created_by) references public.workspace_members(workspace_id,id),
  foreign key(workspace_id,updated_by) references public.workspace_members(workspace_id,id)
);
create index task_order on public.tasks(workspace_id,board_id,column_id,position,id);
create index task_deadlines on public.tasks(workspace_id,due_date) where deleted_at is null and archived_at is null;
create table public.task_assignees (
  workspace_id uuid not null, task_id uuid not null,member_id uuid not null,
  primary key(workspace_id,task_id,member_id),
  foreign key(workspace_id,task_id) references public.tasks(workspace_id,id),
  foreign key(workspace_id,member_id) references public.workspace_members(workspace_id,id)
);
create index tasks_by_member on public.task_assignees(member_id,workspace_id,task_id);
create table public.labels (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  name text not null check(char_length(btrim(name)) between 1 and 40),
  unique(workspace_id,id)
);
create unique index label_names on public.labels(workspace_id,lower(name));
create table public.task_labels (
  workspace_id uuid not null,task_id uuid not null,label_id uuid not null,
  primary key(workspace_id,task_id,label_id),
  foreign key(workspace_id,task_id) references public.tasks(workspace_id,id),
  foreign key(workspace_id,label_id) references public.labels(workspace_id,id)
);
create index tasks_by_label on public.task_labels(workspace_id,label_id);
-- Private command receipts double as a minimal task audit. No public activity feed.
create table public.board_operations (
  workspace_id uuid not null, board_id uuid not null,actor_id uuid not null,
  operation_id uuid not null, entity_id uuid not null, action text not null,
  fingerprint bytea not null,created_at timestamptz not null default now(),
  primary key(actor_id,operation_id),
  foreign key(workspace_id,actor_id) references public.workspace_members(workspace_id,id),
  foreign key(workspace_id,board_id) references public.boards(workspace_id,id)
);
alter table public.board_operations enable row level security;
revoke all on public.board_operations from public,anon,authenticated;
do $$
declare rel text;
begin
  foreach rel in array array['boards','board_columns','tasks','task_assignees','labels','task_labels'] loop
    execute format('alter table public.%I enable row level security',rel);
    execute format('revoke all on public.%I from public,anon,authenticated',rel);
    execute format('grant select on public.%I to authenticated',rel);
    execute format('create policy board_read on public.%I for select to authenticated using (public.is_workspace_member(workspace_id)%s)',rel,
      case when rel='tasks' then ' and deleted_at is null' else '' end);
  end loop;
end $$;
commit;
