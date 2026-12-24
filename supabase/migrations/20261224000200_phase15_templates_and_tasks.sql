begin;

create table public.custom_workspace_templates (
  workspace_id uuid not null references public.workspaces(id),
  id uuid not null default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 100),
  icon text not null,
  modules text[] not null,
  primary key (workspace_id, id),
  unique (workspace_id, name)
);

create table public.workspace_template_creations (
  actor_id uuid not null references public.profiles(id),
  operation_id uuid not null,
  source_workspace_id uuid not null references public.workspaces(id),
  template_id uuid not null,
  title_fingerprint bytea not null,
  created_workspace_id uuid not null references public.workspaces(id),
  primary key (actor_id, operation_id)
);

create table public.task_dependencies (
  workspace_id uuid not null,
  task_id uuid not null,
  prerequisite_id uuid not null,
  primary key (workspace_id, task_id, prerequisite_id),
  check (task_id <> prerequisite_id),
  foreign key (workspace_id, task_id) references public.tasks(workspace_id, id),
  foreign key (workspace_id, prerequisite_id) references public.tasks(workspace_id, id)
);
create index task_dependencies_reverse on public.task_dependencies(workspace_id, prerequisite_id, task_id);

create table public.recurring_tasks (
  workspace_id uuid not null,
  task_id uuid not null,
  creator_id uuid not null,
  interval_days integer not null check (interval_days between 1 and 365),
  next_on date not null check (isfinite(next_on)),
  primary key (workspace_id, task_id),
  foreign key (workspace_id, task_id) references public.tasks(workspace_id, id),
  foreign key (workspace_id, creator_id) references public.workspace_members(workspace_id, id)
);
create index recurring_tasks_next on public.recurring_tasks(next_on, workspace_id, task_id);

create table public.recurring_task_occurrences (
  workspace_id uuid not null,
  source_task_id uuid not null,
  occurrence_on date not null,
  task_id uuid not null,
  primary key (workspace_id, source_task_id, occurrence_on),
  foreign key (workspace_id, source_task_id) references public.tasks(workspace_id, id),
  foreign key (workspace_id, task_id) references public.tasks(workspace_id, id)
);

alter table public.custom_workspace_templates enable row level security;
alter table public.workspace_template_creations enable row level security;
alter table public.task_dependencies enable row level security;
alter table public.recurring_tasks enable row level security;
alter table public.recurring_task_occurrences enable row level security;
revoke all on public.custom_workspace_templates, public.workspace_template_creations, public.task_dependencies,
  public.recurring_tasks, public.recurring_task_occurrences from public, anon, authenticated;

create function public.advanced_workspace_config(ws uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.is_workspace_member(ws) then jsonb_build_object(
    'templates', coalesce((select jsonb_agg(to_jsonb(t) order by t.name)
      from public.custom_workspace_templates t where t.workspace_id = ws
        and public.advanced_feature_enabled(ws, 'templates')
        and public.has_workspace_role(ws, array['owner','admin'])), '[]'::jsonb),
    'dependencies', coalesce((select jsonb_agg(to_jsonb(d) order by d.task_id,d.prerequisite_id)
      from public.task_dependencies d where d.workspace_id = ws
        and public.advanced_feature_enabled(ws, 'dependencies')), '[]'::jsonb),
    'recurrence', coalesce((select jsonb_agg(to_jsonb(r) order by r.next_on,r.task_id)
      from public.recurring_tasks r where r.workspace_id = ws
        and public.advanced_feature_enabled(ws, 'recurrence')), '[]'::jsonb)
  ) end
$$;
revoke all on function public.advanced_workspace_config(uuid) from public, anon;
grant execute on function public.advanced_workspace_config(uuid) to authenticated;

create function public.manage_workspace_template(ws uuid, action text, template_id uuid, title text, request_id uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  source public.workspaces%rowtype;
  saved public.custom_workspace_templates%rowtype;
  previous public.workspace_template_creations%rowtype;
  result uuid;
begin
  if not public.has_workspace_role(ws, array['owner','admin'])
    or not public.advanced_feature_enabled(ws, 'templates') then
    raise exception 'template unavailable' using errcode = '42501';
  end if;
  select * into source from public.workspaces
    where id = ws and archived_at is null and deleted_at is null for update;
  if not found or not public.has_workspace_role(ws, array['owner','admin']) then
    raise exception 'template unavailable' using errcode = '42501';
  end if;
  if action = 'save' then
    insert into public.custom_workspace_templates(workspace_id,name,icon,modules)
      values (ws,btrim(title),source.icon,array(
        select m.module_key from public.workspace_modules m where m.workspace_id = ws and m.is_enabled
      ))
      returning id into result;
  elsif action = 'remove' then
    delete from public.custom_workspace_templates where workspace_id = ws and id = template_id
      returning id into result;
  elsif action = 'use' then
    if request_id is null or title is null then raise exception 'request required' using errcode = '22023'; end if;
    select * into previous from public.workspace_template_creations
      where actor_id = auth.uid() and operation_id = request_id;
    if found then
      if previous.source_workspace_id <> ws or previous.template_id is distinct from template_id
        or previous.title_fingerprint <> sha256(convert_to(btrim(title), 'UTF8')) then
        raise exception 'request reused' using errcode = '22023';
      end if;
      return previous.created_workspace_id;
    end if;
    select * into saved from public.custom_workspace_templates where workspace_id = ws and id = template_id;
    if saved.id is not null then
      result := public.save_workspace(null, 0, 'create', btrim(title), null, 'custom', saved.icon, saved.modules);
      insert into public.workspace_template_creations
        values(auth.uid(), request_id, ws, saved.id, sha256(convert_to(btrim(title), 'UTF8')), result);
    end if;
  end if;
  if result is null then raise exception 'invalid template action' using errcode = '22023'; end if;
  return result;
end $$;
revoke all on function public.manage_workspace_template(uuid,text,uuid,text,uuid) from public, anon;
grant execute on function public.manage_workspace_template(uuid,text,uuid,text,uuid) to authenticated;

create function public.manage_advanced_task(
  ws uuid, action text, task uuid, prerequisite uuid, days integer, start_on date
) returns void language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid;
  local_today date;
  feature text := case when action in ('depend','unlink') then 'dependencies' else 'recurrence' end;
begin
  if not public.has_workspace_role(ws, array['owner','admin','member'])
    or not public.advanced_feature_enabled(ws, feature) then
    raise exception 'task feature unavailable' using errcode = '42501';
  end if;
  select (now() at time zone w.timezone)::date into local_today from public.workspaces w
    where w.id = ws and w.archived_at is null and w.deleted_at is null for update;
  select m.id into member_id from public.workspace_members m
    where m.workspace_id = ws and m.user_id = auth.uid() and m.status = 'active'
      and m.role in ('owner','admin','member');
  if local_today is null or member_id is null
    or not exists (select from public.workspace_modules m where m.workspace_id = ws and m.module_key = 'board' and m.is_enabled)
    or not exists (select from public.tasks t where t.workspace_id = ws and t.id = task and t.deleted_at is null) then
    raise exception 'task unavailable' using errcode = '42501';
  end if;
  case action
    when 'depend' then
      if prerequisite is null or task = prerequisite or not exists (
        select from public.tasks t where t.workspace_id = ws and t.id = prerequisite
          and t.deleted_at is null and t.archived_at is null
      ) or exists (
        with recursive path(id) as (
          select prerequisite
          union
          select d.prerequisite_id from public.task_dependencies d join path p on p.id = d.task_id
            where d.workspace_id = ws
        ) select from path where id = task
      ) then
        raise exception 'invalid dependency' using errcode = '22023';
      end if;
      insert into public.task_dependencies values (ws, task, prerequisite) on conflict do nothing;
    when 'unlink' then
      delete from public.task_dependencies where workspace_id = ws and task_id = task and prerequisite_id = prerequisite;
    when 'repeat' then
      if days is null or days not between 1 and 365 or start_on is null
        or start_on < local_today or start_on > local_today + 365 then
        raise exception 'invalid schedule' using errcode = '22023';
      end if;
      insert into public.recurring_tasks values (ws, task, member_id, days, start_on)
      on conflict (workspace_id, task_id) do update set
        creator_id = excluded.creator_id, interval_days = excluded.interval_days, next_on = excluded.next_on;
    when 'stop' then
      delete from public.recurring_tasks where workspace_id = ws and task_id = task;
    else
      raise exception 'invalid task action' using errcode = '22023';
  end case;
end $$;
revoke all on function public.manage_advanced_task(uuid,text,uuid,uuid,integer,date) from public, anon;
grant execute on function public.manage_advanced_task(uuid,text,uuid,uuid,integer,date) to authenticated;

create function public.generate_recurring_tasks() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  candidate record;
  rule public.recurring_tasks%rowtype;
  source public.tasks%rowtype;
  target_column uuid;
  new_task uuid;
  generated integer := 0;
begin
  if not pg_try_advisory_xact_lock(872819330651035171) then return 0; end if;
  for candidate in
    select r.workspace_id, r.task_id
    from public.recurring_tasks r
    join public.workspaces w on w.id = r.workspace_id and w.deleted_at is null and w.archived_at is null
    join public.tasks t on t.workspace_id = r.workspace_id and t.id = r.task_id
      and t.archived_at is null and t.deleted_at is null
    join public.workspace_members m on m.workspace_id = r.workspace_id and m.id = r.creator_id
      and m.status = 'active' and m.role in ('owner','admin','member')
    join public.profiles p on p.id = m.user_id and p.status = 'active' and p.deleted_at is null
    join public.workspace_modules mod on mod.workspace_id = w.id and mod.module_key = 'board' and mod.is_enabled
    where r.next_on <= (now() at time zone w.timezone)::date
      and public.advanced_feature_enabled(r.workspace_id, 'recurrence')
      and exists (select from public.board_columns c where c.workspace_id = w.id
        and c.board_id = t.board_id and not c.is_completed)
    order by r.next_on, r.workspace_id, r.task_id limit 20
  loop
    perform from public.workspaces w where w.id = candidate.workspace_id
      and w.archived_at is null and w.deleted_at is null for update of w;
    if not found or not public.advanced_feature_enabled(candidate.workspace_id, 'recurrence') then continue; end if;
    select r.* into rule from public.recurring_tasks r
    join public.workspaces w on w.id = r.workspace_id
    join public.workspace_members m on m.workspace_id = r.workspace_id and m.id = r.creator_id
      and m.status = 'active' and m.role in ('owner','admin','member')
    join public.profiles p on p.id = m.user_id and p.status = 'active' and p.deleted_at is null
    join public.workspace_modules mod on mod.workspace_id = w.id and mod.module_key = 'board' and mod.is_enabled
    where r.workspace_id = candidate.workspace_id and r.task_id = candidate.task_id
      and r.next_on <= (now() at time zone w.timezone)::date;
    if not found then continue; end if;
    select t.* into source from public.tasks t where t.workspace_id = rule.workspace_id and t.id = rule.task_id
      and t.archived_at is null and t.deleted_at is null;
    if not found then continue; end if;
    select c.id into target_column from public.board_columns c
      where c.workspace_id = rule.workspace_id and c.board_id = source.board_id and not c.is_completed
      order by c.position, c.id limit 1;
    if not found then continue; end if;
    if not exists (select from public.recurring_task_occurrences o
      where o.workspace_id = rule.workspace_id and o.source_task_id = rule.task_id and o.occurrence_on = rule.next_on) then
      new_task := gen_random_uuid();
      insert into public.tasks(workspace_id,board_id,column_id,id,title,description,priority,due_date,position,created_by,updated_by)
      values(rule.workspace_id,source.board_id,target_column,new_task,source.title,source.description,source.priority,rule.next_on,
        public.phase04_gap(rule.workspace_id,source.board_id,target_column,new_task,null),rule.creator_id,rule.creator_id);
      insert into public.recurring_task_occurrences values(rule.workspace_id, rule.task_id, rule.next_on, new_task);
      generated := generated + 1;
    end if;
    update public.recurring_tasks set next_on = rule.next_on + rule.interval_days
      where workspace_id = rule.workspace_id and task_id = rule.task_id;
  end loop;
  return generated;
end $$;
revoke all on function public.generate_recurring_tasks() from public, anon, authenticated;
grant execute on function public.generate_recurring_tasks() to service_role;

commit;
