begin;

alter table public.workspace_modules drop constraint released_modules;
alter table public.workspace_modules add constraint released_modules
 check (not is_enabled or module_key in ('board','logistics','finance','budget','calendar','notes','files'));

create function public.productivity_modules() returns trigger language plpgsql security definer set search_path='' as $$
declare keys text[]; modes text[]:=array['budget','calendar','notes','files'];
begin
 if tg_table_name='workspaces' then
  keys:=coalesce(new.planned_modules,array[]::text[]);
  update public.workspace_modules set is_enabled=module_key=any(keys),updated_at=now()
   where workspace_id=new.id and module_key=any(modes);
 elsif new.module_key=any(modes) then
  select coalesce(new.module_key=any(w.planned_modules),false) into new.is_enabled from public.workspaces w where w.id=new.workspace_id;
 end if;
 return new;
end $$;
revoke all on function public.productivity_modules() from public,anon,authenticated;
create trigger productivity_preference after update of planned_modules on public.workspaces for each row execute function public.productivity_modules();
create trigger productivity_default before insert on public.workspace_modules for each row execute function public.productivity_modules();
update public.workspace_modules m set is_enabled=coalesce(m.module_key=any(w.planned_modules),false)
 from public.workspaces w where w.id=m.workspace_id and m.module_key in ('budget','calendar','notes','files') and w.deleted_at is null;

create table public.productivity_entries(
 workspace_id uuid not null references public.workspaces(id), id uuid not null,
 module_key text not null check(module_key in ('notes','calendar','budget')),
 title text not null check(length(btrim(title)) between 1 and 120),
 body text not null default '' check(length(body)<=20000),
 event_on date, amount_idr bigint, category text, pinned boolean not null default false,
 version int not null default 1 check(version>0), deleted_at timestamptz,
 updated_at timestamptz not null default now(), primary key(workspace_id,id),
 check((module_key='calendar')=(event_on is not null)),
 check(module_key<>'calendar' or isfinite(event_on)),
 check((module_key='budget')=(amount_idr is not null)),
 check(amount_idr is null or amount_idr between 1 and 1000000000000),
 check(category is null or (module_key='budget' and length(btrim(category)) between 1 and 60)),
 check(module_key='notes' or not pinned)
);
create unique index budget_scope on public.productivity_entries(workspace_id,coalesce(lower(category),''))
 where module_key='budget' and deleted_at is null;
create index productivity_lookup on public.productivity_entries(workspace_id,module_key,event_on,pinned,updated_at)
 where deleted_at is null;
create table public.productivity_receipts(
 workspace_id uuid not null references public.workspaces(id),
 actor_id uuid not null,
 operation_id uuid not null,
 request jsonb not null,
 primary key(workspace_id,actor_id,operation_id),
 foreign key(workspace_id,actor_id) references public.workspace_members(workspace_id,id)
);
alter table public.productivity_entries enable row level security;
alter table public.productivity_receipts enable row level security;
revoke all on public.productivity_entries,public.productivity_receipts from public,anon,authenticated;
grant select on public.productivity_entries to authenticated;
create function public.productivity_visible(ws uuid,kind text) returns boolean language sql stable security definer set search_path='' as $$
 select public.is_workspace_member(ws) and exists(select from public.workspace_modules where workspace_id=ws and module_key=kind and is_enabled)
 and (kind<>'budget' or public.finance_visible(ws))
$$;
revoke all on function public.productivity_visible(uuid,text) from public,anon;
grant execute on function public.productivity_visible(uuid,text) to authenticated;
create policy read_productivity on public.productivity_entries for select to authenticated
 using(deleted_at is null and public.productivity_visible(workspace_id,module_key));

create function public.productivity_write(cmd jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 ws uuid:=(cmd->>'workspaceId')::uuid; eid uuid:=(cmd->>'entityId')::uuid; op uuid:=(cmd->>'operationId')::uuid;
 action text:=cmd->>'action'; p jsonb:=cmd->'payload'; kind text:=p->>'module_key'; actor uuid; prior jsonb;
 expected_version int:=(cmd->>'baseVersion')::int;
begin
 perform from public.workspaces where id=ws and archived_at is null and deleted_at is null for update;
 if not found or auth.uid() is distinct from (cmd->>'accountId')::uuid
 or not public.productivity_visible(ws,kind)
 or not public.has_workspace_role(ws,case when kind='budget' then array['owner','admin'] else array['owner','admin','member'] end)
 then raise exception 'denied' using errcode='42501'; end if;
 select id into strict actor from public.workspace_members where workspace_id=ws and user_id=auth.uid() and status='active';
 select request into prior from public.productivity_receipts where workspace_id=ws and actor_id=actor and operation_id=op;
 if found then
  if prior<>cmd then raise exception 'operation reused' using errcode='22023';end if;
  return eid;
 end if;
 if action='productivity.create' and expected_version=0 then
  insert into public.productivity_entries(workspace_id,id,module_key,title,body,event_on,amount_idr,category,pinned)
  values(ws,eid,kind,btrim(p->>'title'),coalesce(p->>'body',''),(p->>'event_on')::date,(p->>'amount_idr')::bigint,nullif(btrim(p->>'category'),''),coalesce((p->>'pinned')::boolean,false));
 elsif action='productivity.edit' then
  update public.productivity_entries set title=btrim(p->>'title'),body=coalesce(p->>'body',''),
   event_on=(p->>'event_on')::date,amount_idr=(p->>'amount_idr')::bigint,category=nullif(btrim(p->>'category'),''),
   pinned=coalesce((p->>'pinned')::boolean,false),version=version+1,updated_at=now()
  where workspace_id=ws and id=eid and module_key=kind and version=expected_version and deleted_at is null;
  if not found then raise exception 'stale' using errcode='40001'; end if;
 elsif action='productivity.delete' then
  update public.productivity_entries set deleted_at=now(),version=version+1,updated_at=now()
  where workspace_id=ws and id=eid and module_key=kind and version=expected_version and deleted_at is null;
  if not found then raise exception 'stale' using errcode='40001'; end if;
 else raise exception 'invalid action' using errcode='22023'; end if;
 insert into public.productivity_receipts values(ws,actor,op,cmd);
 insert into public.activity_logs(workspace_id,actor_id,action) values(ws,actor,action);
 return eid;
end $$;
revoke all on function public.productivity_write(jsonb) from public,anon;
grant execute on function public.productivity_write(jsonb) to authenticated;
alter function public.workspace_download(uuid) rename to phase10_download;
create function public.workspace_download(ws uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select public.phase10_download(ws)||jsonb_build_object('productivity',
 array(select to_jsonb(e) from public.productivity_entries e where workspace_id=ws order by pinned desc,updated_at desc,id))
$$;
revoke all on function public.workspace_download(uuid) from public,anon;
grant execute on function public.workspace_download(uuid) to authenticated;
create table public.workspace_documents(
 workspace_id uuid not null references public.workspaces(id), id uuid not null,
 author_id uuid not null, title text not null check(length(btrim(title)) between 1 and 120),
 folder text not null default '' check(length(folder)<=80),
 object_name text not null unique, created_at timestamptz not null default now(), archived_at timestamptz,
 primary key(workspace_id,id),foreign key(workspace_id,author_id) references public.workspace_members(workspace_id,id)
);
create index documents_workspace on public.workspace_documents(workspace_id,folder,created_at desc) where archived_at is null;
alter table public.workspace_documents enable row level security;
revoke all on public.workspace_documents from public,anon,authenticated;
grant select on public.workspace_documents to authenticated;
create policy documents_read on public.workspace_documents for select to authenticated
 using(archived_at is null and public.productivity_visible(workspace_id,'files'));
create policy documents_upload on storage.objects for insert to authenticated with check(
 bucket_id='workspace-files' and owner_id=auth.uid()::text
 and name ~ '^[0-9a-f-]{36}/document/[0-9a-f-]{36}-file[.](jpg|png|pdf)$'
 and exists(select from public.workspaces w where w.id::text=split_part(storage.objects.name,'/',1) and w.archived_at is null
  and public.has_workspace_role(w.id,array['owner','admin','member']) and public.productivity_visible(w.id,'files'))
);
create policy documents_download on storage.objects for select to authenticated using(
 bucket_id='workspace-files' and exists(select from public.workspace_documents d where d.object_name=storage.objects.name)
);
create function public.manage_document(ws uuid,eid uuid,filename text,title text,folder text,archive boolean) returns void
 language plpgsql security definer set search_path='' as $$
declare actor uuid; object_path text :=ws::text||'/document/'||filename;
begin
 perform from public.workspaces where id=ws and archived_at is null and deleted_at is null for update;
 if not found or not public.productivity_visible(ws,'files') or not public.has_workspace_role(ws,array['owner','admin','member'])
 then raise exception 'denied' using errcode='42501'; end if;
 select id into strict actor from public.workspace_members where workspace_id=ws and user_id=auth.uid() and status='active';
 if archive then
  update public.workspace_documents set archived_at=now() where workspace_id=ws and id=eid and archived_at is null
   and (author_id=actor or public.has_workspace_role(ws,array['owner','admin']));
  if not found then raise exception 'denied' using errcode='42501'; end if;
 else
  if filename is null or filename !~ ('^'||eid::text||'-file[.](jpg|png|pdf)$') or not exists(select from storage.objects o where o.bucket_id='workspace-files' and o.name=object_path and o.owner_id=auth.uid()::text)
  then raise exception 'file unavailable' using errcode='42501'; end if;
  insert into public.workspace_documents(workspace_id,id,author_id,title,folder,object_name)
    values(ws,eid,actor,btrim(title),btrim(folder),object_path) on conflict(workspace_id,id) do nothing;
 end if;
end $$;
revoke all on function public.manage_document(uuid,uuid,text,text,text,boolean) from public,anon;
grant execute on function public.manage_document(uuid,uuid,text,text,text,boolean) to authenticated;

commit;
