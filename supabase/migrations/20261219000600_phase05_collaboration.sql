begin;
create table public.task_checklist_items(
 id uuid primary key,workspace_id uuid not null,task_id uuid not null,parent_id uuid,
 title text not null check(length(btrim(title)) between 1 and 200),done boolean not null default false,
 member_id uuid,version int not null default 1,created_at timestamptz not null default now(),
 unique(workspace_id,id),unique(workspace_id,task_id,id),
 foreign key(workspace_id,task_id) references public.tasks(workspace_id,id),
 foreign key(workspace_id,member_id) references public.workspace_members(workspace_id,id),
 foreign key(workspace_id,task_id,parent_id) references public.task_checklist_items(workspace_id,task_id,id)
);
create index checklist_owner on public.task_checklist_items(workspace_id,member_id);
create table public.task_comments(
 id uuid primary key,workspace_id uuid not null,task_id uuid not null,parent_id uuid,
 author_id uuid not null,body text not null check(length(btrim(body)) between 1 and 4000),
 created_at timestamptz not null default now(),unique(workspace_id,id),unique(workspace_id,task_id,id),
 foreign key(workspace_id,task_id) references public.tasks(workspace_id,id),
 foreign key(workspace_id,author_id) references public.workspace_members(workspace_id,id),
 foreign key(workspace_id,task_id,parent_id) references public.task_comments(workspace_id,task_id,id)
);
create table public.comment_mentions(
 workspace_id uuid not null,comment_id uuid not null,member_id uuid not null,
 primary key(workspace_id,comment_id,member_id),
 foreign key(workspace_id,comment_id) references public.task_comments(workspace_id,id),
 foreign key(workspace_id,member_id) references public.workspace_members(workspace_id,id)
);
create table public.attachments(
 id uuid primary key,workspace_id uuid not null,task_id uuid not null,author_id uuid not null,
 path text not null unique,name text not null check(length(name) between 1 and 140),
 created_at timestamptz not null default now(),unique(workspace_id,id),
 foreign key(workspace_id,task_id) references public.tasks(workspace_id,id),
 foreign key(workspace_id,author_id) references public.workspace_members(workspace_id,id)
);
create index attachment_task on public.attachments(workspace_id,task_id);
create table public.activity_logs(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,actor_id uuid not null,
 task_id uuid,action text not null,created_at timestamptz not null default now(),unique(workspace_id,id),
 foreign key(workspace_id,task_id) references public.tasks(workspace_id,id),
 foreign key(workspace_id,actor_id) references public.workspace_members(workspace_id,id)
);
create index activity_recent on public.activity_logs(workspace_id,created_at desc);
create table public.notifications(
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null,member_id uuid not null,
 task_id uuid not null,kind text not null,created_at timestamptz not null default now(),read_at timestamptz,
 unique(workspace_id,id),foreign key(workspace_id,task_id) references public.tasks(workspace_id,id),
 foreign key(workspace_id,member_id) references public.workspace_members(workspace_id,id)
);
create index personal_notifications on public.notifications(member_id,created_at desc);
do $$
declare rel text;
begin
 foreach rel in array array['task_checklist_items','task_comments','comment_mentions','attachments','activity_logs','notifications'] loop
  execute format('alter table public.%I enable row level security',rel);
  execute format('revoke all on public.%I from public,anon,authenticated',rel);
  execute format('grant select on public.%I to authenticated',rel);
  if rel<>'notifications' then
   execute format('create policy members on public.%I for select to authenticated using(public.is_workspace_member(workspace_id))',rel);
  end if;
 end loop;
end $$;
create policy own_inbox on public.notifications for select to authenticated using(
 exists(select from public.workspace_members m where m.id=member_id and m.user_id=auth.uid() and m.status='active'));
create policy own_read on public.notifications for update to authenticated using(
 exists(select from public.workspace_members m where m.id=member_id and m.user_id=auth.uid() and m.status='active'));
grant update(read_at) on public.notifications to authenticated;

create function public.phase05_log() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.action like 'check.%' or new.action in ('comment.add','file.add') then return new; end if;
 insert into public.activity_logs(workspace_id,actor_id,action,task_id)
 values(new.workspace_id,new.actor_id,new.action,
 case when new.action like 'task.%' then new.entity_id end);
 return new;
end $$;
revoke all on function public.phase05_log() from public,anon,authenticated;
create trigger board_audit after insert on public.board_operations for each row execute function public.phase05_log();

-- Compare the final assignment set against the previous set (board_write replaces joins).
alter function public.board_write(jsonb) rename to phase04_write;
revoke all on function public.phase04_write(jsonb) from public,anon,authenticated;
create function public.board_write(cmd jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 ws uuid:=(cmd->>'workspaceId')::uuid; b uuid:=(cmd->>'boardId')::uuid;
 entity uuid:=(cmd->>'entityId')::uuid; op uuid:=(cmd->>'operationId')::uuid;
 act text:=cmd->>'action'; p jsonb:=cmd->'payload'; actor uuid; prior uuid[];
 task uuid:=(p->>'taskId')::uuid; parent uuid:=(p->>'parent')::uuid; recipient uuid;
 digest bytea:=sha256(convert_to(cmd::text,'UTF8')); receipt public.board_operations%rowtype;
begin
 perform 1 from public.workspaces where id=ws and archived_at is null and deleted_at is null
   and public.has_workspace_role(ws,array['owner','admin','member']) for update;
 if not found or not public.has_workspace_role(ws,array['owner','admin','member'])
   or not exists(select from public.workspace_modules where workspace_id=ws and module_key='board' and is_enabled)
 then raise exception 'denied' using errcode='42501'; end if;
 select id into strict actor from public.workspace_members where workspace_id=ws and user_id=auth.uid() and status='active';
 select * into receipt from public.board_operations where actor_id=actor and operation_id=op;
 if found then
   if receipt.fingerprint<>digest then raise exception 'operation reused' using errcode='22023'; end if;
   return receipt.entity_id;
 end if;
 if act not in ('check.add','check.toggle','check.remove','comment.add','file.add') then
   select array(select member_id from public.task_assignees where workspace_id=ws and task_id=entity) into prior;
   perform public.phase04_write(cmd);
   if act in ('task.create','task.edit') then
     insert into public.notifications(workspace_id,member_id,task_id,kind)
     select ws,member_id,entity,'assigned' from public.task_assignees
     where workspace_id=ws and task_id=entity and member_id<>actor and not(member_id=any(prior));
   end if;
   return entity;
 end if;
 perform 1 from public.tasks where workspace_id=ws and board_id=b and id=task and deleted_at is null;
 if not found then raise exception 'task unavailable' using errcode='22023'; end if;
 if act='check.add' then
   recipient:=(p->>'memberId')::uuid;
   if recipient is not null and not exists(select from public.workspace_members where workspace_id=ws and id=recipient and status='active')
     then raise exception 'invalid member' using errcode='22023'; end if;
   insert into public.task_checklist_items(workspace_id,task_id,id,title,parent_id,member_id) values(ws,task,entity,p->>'text',parent,recipient);
 elsif act in ('check.toggle','check.remove') then
   if act='check.toggle' then
     update public.task_checklist_items set done=(p->>'done')::boolean,version=version+1
       where workspace_id=ws and task_id=task and id=entity and version=(p->>'version')::int;
   else
     delete from public.task_checklist_items where workspace_id=ws and task_id=task and id=entity and version=(p->>'version')::int;
   end if;
   if not found then raise exception 'stale item' using errcode='40001'; end if;
 elsif act='comment.add' then
   insert into public.task_comments(workspace_id,task_id,id,body,parent_id,author_id) values(ws,task,entity,p->>'text',parent,actor);
   for recipient in select distinct value::uuid from jsonb_array_elements_text(p->'mentions') loop
     if not exists(select from public.workspace_members where workspace_id=ws and id=recipient and status='active')
       then raise exception 'invalid mention' using errcode='22023'; end if;
     insert into public.comment_mentions values(ws,entity,recipient);
     if recipient<>actor then
       insert into public.notifications(workspace_id,member_id,task_id,kind) values(ws,recipient,task,'mention');
     end if;
   end loop;
   select author_id into recipient from public.task_comments where id=parent and workspace_id=ws and task_id=task;
   if exists(select from public.comment_mentions where workspace_id=ws and comment_id=entity and member_id=recipient)
     then recipient:=null; end if;
 else
   if not exists(select from storage.objects where bucket_id='workspace-files' and name=p->>'path'
      and owner_id=auth.uid()::text and name=ws::text||'/task/'||task::text||'/'||entity::text||'-'||(p->>'name'))
     then raise exception 'invalid file' using errcode='42501'; end if;
   insert into public.attachments(workspace_id,task_id,id,author_id,path,name) values(ws,task,entity,actor,p->>'path',p->>'name');
 end if;
 if recipient<>actor then
   insert into public.notifications(workspace_id,member_id,task_id,kind)
   values(ws,recipient,task,case when act='comment.add' then 'reply' else 'assigned' end);
 end if;
 insert into public.activity_logs(workspace_id,actor_id,action,task_id) values(ws,actor,act,task);
 insert into public.board_operations(workspace_id,board_id,actor_id,operation_id,entity_id,action,fingerprint)
 values(ws,b,actor,op,entity,act,digest);
 return entity;
end $$;
revoke all on function public.board_write(jsonb) from public,anon;
grant execute on function public.board_write(jsonb) to authenticated;

alter function public.board_snapshot(uuid,uuid) rename to phase04_snapshot;
create function public.board_snapshot(ws uuid,b uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 with scope as (select id from public.tasks where workspace_id=ws and board_id=b)
 select public.phase04_snapshot(ws,b)||jsonb_build_object(
 'checks',array(select to_jsonb(i) from public.task_checklist_items i where workspace_id=ws and task_id in (select id from scope) order by created_at,id),
 'comments',array(select to_jsonb(c)||jsonb_build_object('mentions',array(select member_id from public.comment_mentions m where m.workspace_id=ws and m.comment_id=c.id))
   from public.task_comments c where workspace_id=ws and task_id in (select id from scope) order by created_at,id),
 'files',array(select to_jsonb(f) from public.attachments f where workspace_id=ws and task_id in (select id from scope) order by created_at));
$$;
revoke all on function public.board_snapshot(uuid,uuid) from public,anon;
grant execute on function public.board_snapshot(uuid,uuid) to authenticated;

create view public.my_subtasks with (security_invoker=true) as
 select i.id,i.title,i.task_id,t.title as task_title,t.due_date,t.workspace_id,t.board_id
 from public.task_checklist_items i join public.tasks t on t.workspace_id=i.workspace_id and t.id=i.task_id
 join public.workspace_members m on m.workspace_id=i.workspace_id and m.id=i.member_id
 join public.workspaces w on w.id=i.workspace_id
 where m.user_id=auth.uid() and m.status='active' and not i.done and t.archived_at is null and w.archived_at is null;
grant select on public.my_subtasks to authenticated;
commit;
