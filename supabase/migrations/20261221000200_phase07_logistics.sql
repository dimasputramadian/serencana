begin;
alter table public.workspace_modules drop constraint released_modules;
alter table public.workspace_modules add constraint released_modules check(not is_enabled or module_key in ('board','logistics'));
update public.workspace_modules m set is_enabled=coalesce('logistics'=any(w.planned_modules),w.template_key not in ('general','custom')),updated_at=now()
from public.workspaces w where m.workspace_id=w.id and m.module_key='logistics' and w.deleted_at is null;

create function public.logistics_preference() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='workspaces' then
  update public.workspace_modules set is_enabled=coalesce('logistics'=any(new.planned_modules),new.template_key not in ('general','custom')),updated_at=now()
   where workspace_id=new.id and module_key='logistics';
 elsif new.module_key='logistics' then
  select coalesce('logistics'=any(w.planned_modules),w.template_key not in ('general','custom')) into new.is_enabled from public.workspaces w where w.id=new.workspace_id;
 end if;
 return new;
end $$;
revoke all on function public.logistics_preference() from public,anon,authenticated;
create trigger logistics_preference after update of planned_modules on public.workspaces for each row execute function public.logistics_preference();
create trigger logistics_default before insert on public.workspace_modules for each row execute function public.logistics_preference();

create table public.logistics_items(
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 id uuid not null, primary key(workspace_id,id),
 name text not null check(length(btrim(name)) between 1 and 120),
 category text not null check(length(category)<=80),
 quantity numeric not null check(quantity>0 and quantity<=999999999 and quantity=round(quantity,3)),
 unit text not null check(length(btrim(unit)) between 1 and 24),
 notes text not null check(length(notes)<=3000),
 pic_id uuid, deadline date, task_id uuid,
 status text not null check(status in ('pending','in_progress','ready')),
 estimated_idr bigint check(estimated_idr between 0 and 9007199254740991),
 version integer not null default 1 check(version>0),
 updated_at timestamptz not null default now(),deleted_at timestamptz,
 foreign key(workspace_id,pic_id) references public.workspace_members(workspace_id,id),
 foreign key(workspace_id,task_id) references public.tasks(workspace_id,id)
);
create index logistics_list on public.logistics_items(workspace_id,status,deadline) where deleted_at is null;
create index logistics_pic on public.logistics_items(workspace_id,pic_id);
create index logistics_task on public.logistics_items(workspace_id,task_id);
create table public.logistics_receipts(
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 actor_id uuid not null, operation_id uuid not null, fingerprint bytea not null,
 primary key(workspace_id,actor_id,operation_id),
 foreign key(workspace_id,actor_id) references public.workspace_members(workspace_id,id)
);
alter table public.logistics_items enable row level security;
alter table public.logistics_receipts enable row level security;
revoke all on public.logistics_items,public.logistics_receipts from public,anon,authenticated;
grant select on public.logistics_items to authenticated;
create policy logistics_read on public.logistics_items for select to authenticated using(deleted_at is null and public.is_workspace_member(workspace_id)
 and exists(select from public.workspace_modules m where m.workspace_id=logistics_items.workspace_id and m.module_key='logistics' and m.is_enabled));

create function public.logistics_write(cmd jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 ws uuid:=(cmd->>'workspaceId')::uuid; item uuid:=(cmd->>'entityId')::uuid;
 op uuid:=(cmd->>'operationId')::uuid; act text:=cmd->>'action';
 p jsonb:=cmd->'payload'; actor uuid; prior bytea;
 digest bytea:=sha256(convert_to(cmd::text,'UTF8'));
 pic uuid:=(p->>'pic_id')::uuid; task uuid:=(p->>'task_id')::uuid;
 base integer:=(cmd->>'baseVersion')::integer;
begin
 perform from public.workspaces where id=ws and archived_at is null and deleted_at is null for update;
 if not found or auth.uid() is null or (cmd->>'accountId')::uuid is distinct from auth.uid()
   or not exists(select from public.workspace_modules where workspace_id=ws and module_key='logistics' and is_enabled)
 then raise exception 'access denied' using errcode='42501'; end if;
 select id into actor from public.workspace_members where workspace_id=ws and user_id=auth.uid() and status='active' and role in ('owner','admin','member') for share;
 if actor is null then raise exception 'access denied' using errcode='42501'; end if;
 select fingerprint into prior from public.logistics_receipts where workspace_id=ws and actor_id=actor and operation_id=op;
 if found then
  if prior<>digest then raise exception 'operation reused' using errcode='22023'; end if;
  return item;
 end if;
 if act='logistics.delete' then
  update public.logistics_items set deleted_at=now(),updated_at=now(),version=version+1
   where workspace_id=ws and id=item and version=base and deleted_at is null;
  if not found then raise exception 'item changed' using errcode='40001'; end if;
 elsif act in ('logistics.create','logistics.edit') then
  if pic is not null and not exists(select from public.workspace_members where workspace_id=ws and id=pic and status='active' for share)
    or task is not null and not exists(select from public.tasks where workspace_id=ws and id=task and archived_at is null and deleted_at is null for share)
    or (p->>'estimated_idr') !~ '^[0-9]+$' then raise exception 'invalid details' using errcode='22023'; end if;
  if act='logistics.create' and base=0 then
   insert into public.logistics_items(workspace_id,id,name,category,quantity,unit,notes,pic_id,deadline,status,task_id,estimated_idr)
   values(ws,item,btrim(p->>'name'),btrim(p->>'category'),(p->>'quantity')::numeric,btrim(p->>'unit'),p->>'notes',pic,(p->>'deadline')::date,p->>'status',task,(p->>'estimated_idr')::bigint);
  elsif act='logistics.edit' then
   update public.logistics_items set name=btrim(p->>'name'),category=btrim(p->>'category'),quantity=(p->>'quantity')::numeric,
    unit=btrim(p->>'unit'),notes=p->>'notes',pic_id=pic,deadline=(p->>'deadline')::date,status=p->>'status',
    task_id=task,estimated_idr=(p->>'estimated_idr')::bigint,updated_at=now(),version=version+1
    where workspace_id=ws and id=item and version=base and deleted_at is null;
   if not found then raise exception 'item changed' using errcode='40001'; end if;
  else raise exception 'invalid version' using errcode='22023'; end if;
 else raise exception 'invalid action' using errcode='22023'; end if;
 insert into public.logistics_receipts values(ws,actor,op,digest);
 insert into public.activity_logs(workspace_id,actor_id,action) values(ws,actor,act);
 return item;
end $$;
revoke all on function public.logistics_write(jsonb) from public,anon;
grant execute on function public.logistics_write(jsonb) to authenticated;
alter function public.workspace_download(uuid) rename to phase06_download;
create function public.workspace_download(ws uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select public.phase06_download(ws)||jsonb_build_object('items',array(select to_jsonb(i) from public.logistics_items i where workspace_id=ws order by deadline,name,id));
$$;
revoke all on function public.workspace_download(uuid) from public,anon;
grant execute on function public.workspace_download(uuid) to authenticated;
commit;
