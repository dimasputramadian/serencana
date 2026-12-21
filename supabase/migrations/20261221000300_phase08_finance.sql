-- Apply after Phase 07. All financial mutations lock the workspace first.
begin;
alter table public.workspace_modules drop constraint released_modules;
alter table public.workspace_modules add constraint released_modules check(not is_enabled or module_key in ('board','logistics','finance'));
alter table public.workspaces add column ledger_version bigint not null default 0,
 add column frozen_through bigint not null default 0;
create function public.finance_setting() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='workspaces' then
  update public.workspace_modules set is_enabled=coalesce('finance'=any(new.planned_modules),new.template_key not in ('general','custom')),updated_at=now()
   where workspace_id=new.id and module_key='finance';
 elsif new.module_key='finance' then
  select coalesce('finance'=any(w.planned_modules),w.template_key not in ('general','custom')) into new.is_enabled from public.workspaces w where w.id=new.workspace_id;
 end if;
 return new;
end $$;
revoke all on function public.finance_setting() from public,anon,authenticated;
create trigger finance_preference after update of planned_modules on public.workspaces for each row execute function public.finance_setting();
create trigger finance_default before insert on public.workspace_modules for each row execute function public.finance_setting();
update public.workspace_modules m set is_enabled=coalesce('finance'=any(w.planned_modules),w.template_key not in ('general','custom'))
from public.workspaces w where m.workspace_id=w.id and m.module_key='finance' and w.deleted_at is null;

create table public.expenses(
 workspace_id uuid not null references public.workspaces(id),id uuid not null,
 title text not null check(length(btrim(title)) between 1 and 120),
 category text not null check(length(btrim(category)) between 1 and 60),
 spent_on date not null check(isfinite(spent_on)),
 amount_idr bigint not null check(amount_idr between 1 and 1000000000000),
 payer_id uuid not null,created_by uuid not null,task_id uuid,logistics_item_id uuid,
 mode text not null check(mode in ('equal','selected','exact','weighted')),
 version int not null default 1,created_revision bigint not null,voided boolean not null default false,
 primary key(workspace_id,id),
 foreign key(workspace_id,payer_id) references public.workspace_members(workspace_id,id),
 foreign key(workspace_id,created_by) references public.workspace_members(workspace_id,id),
 foreign key(workspace_id,task_id) references public.tasks(workspace_id,id),
 foreign key(workspace_id,logistics_item_id) references public.logistics_items(workspace_id,id)
);
create index expense_dates on public.expenses(workspace_id,spent_on desc);
create index expense_task on public.expenses(workspace_id,task_id);
create index expense_item on public.expenses(workspace_id,logistics_item_id);
create table public.expense_splits(
 workspace_id uuid not null,expense_id uuid not null,member_id uuid not null,
 input bigint not null check(input between 0 and 1000000000000),
 amount_idr bigint not null check(amount_idr>=0),
 primary key(workspace_id,expense_id,member_id),
 foreign key(workspace_id,expense_id) references public.expenses(workspace_id,id),
 foreign key(workspace_id,member_id) references public.workspace_members(workspace_id,id)
);
create index expense_shares on public.expense_splits(workspace_id,member_id);
create table public.finance_audit(
 workspace_id uuid not null,actor_id uuid not null,operation_id uuid not null,
 revision bigint not null,action text not null,entity_id uuid not null,
 fingerprint bytea not null,record jsonb not null,created_at timestamptz not null default now(),
 primary key(workspace_id,revision), unique(workspace_id,actor_id,operation_id),
 foreign key(workspace_id,actor_id) references public.workspace_members(workspace_id,id)
);
create function public.finance_visible(ws uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.is_workspace_member(ws) and exists(select from public.workspace_modules where workspace_id=ws and module_key='finance' and is_enabled)
$$;
revoke all on function public.finance_visible(uuid) from public,anon;
grant execute on function public.finance_visible(uuid) to authenticated;
do $$ declare rel text; begin
 foreach rel in array array['expenses','expense_splits','finance_audit'] loop
 execute format('alter table public.%I enable row level security',rel);
 execute format('revoke all on public.%I from public, anon, authenticated',rel);
 execute format('grant select on public.%I to authenticated',rel);
 execute format('create policy financial_read on public.%I for select to authenticated using(public.finance_visible(workspace_id))',rel);
 end loop;
end $$;
-- One source for both lifecycle checks and settlement exposure. Never sum linked subtotals.
create function public.ledger(ws uuid) returns table(mid uuid,net numeric) language sql stable set search_path='' as $$
 select who,sum(value) from (
 select payer_id who,amount_idr value from public.expenses where workspace_id=ws and not voided
 union all select s.member_id,-s.amount_idr from public.expense_splits s join public.expenses e on e.workspace_id=s.workspace_id and e.id=s.expense_id where s.workspace_id=ws and not e.voided
 ) entries group by who
$$;
create function public.has_exposure(ws uuid,person uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.ledger(ws) where (person is null or mid=person) and net<>0)
$$;
create function public.guard_finance() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='workspace_members' then
  if old.status='active' and new.status<>'active' then
   perform from public.workspaces where id=old.workspace_id for update;
   if public.has_exposure(old.workspace_id,old.id) then raise exception 'outstanding balance' using errcode='23514'; end if;
  end if;
 elsif public.has_exposure(old.id,null) and (new.archived_at is not null or new.deleted_at is not null or not coalesce('finance'=any(new.planned_modules),new.template_key not in ('general','custom'))) then
   raise exception 'outstanding balance' using errcode='23514';
 end if;
 return new;
end $$;
create trigger finance_member_guard before update of status on public.workspace_members for each row execute function public.guard_finance();
create trigger finance_space_guard before update of archived_at,deleted_at,planned_modules on public.workspaces for each row execute function public.guard_finance();

create function public.finance_actor(cmd jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare ws uuid:=(cmd->>'workspaceId')::uuid; actor uuid; old_hash bytea;
begin
 perform from public.workspaces where id=ws and archived_at is null and deleted_at is null for update;
 if not found or not public.finance_visible(ws) or auth.uid() is distinct from (cmd->>'accountId')::uuid then raise exception 'denied' using errcode='42501'; end if;
 select id into strict actor from public.workspace_members where workspace_id=ws and user_id=auth.uid() and status='active' for share;
 select fingerprint into old_hash from public.finance_audit where workspace_id=ws and actor_id=actor and operation_id=(cmd->>'operationId')::uuid;
 if found then
  if old_hash<>sha256(convert_to(cmd::text,'UTF8')) then raise exception 'key reused' using errcode='22023'; end if;
  return null;
 end if;
 return actor;
end $$;
create function public.finance_commit(cmd jsonb,actor uuid,snapshot jsonb) returns void language plpgsql security definer set search_path='' as $$
declare ws uuid:=(cmd->>'workspaceId')::uuid; rev bigint;
begin
 update public.workspaces set ledger_version=ledger_version+1 where id=ws returning ledger_version into rev;
 insert into public.finance_audit(workspace_id,actor_id,operation_id,revision,action,entity_id,fingerprint,record)
 values(ws,actor,(cmd->>'operationId')::uuid,rev,cmd->>'action',(cmd->>'entityId')::uuid,sha256(convert_to(cmd::text,'UTF8')),snapshot);
end $$;
revoke all on function public.ledger(uuid),public.has_exposure(uuid,uuid),public.guard_finance(),public.finance_actor(jsonb),public.finance_commit(jsonb,uuid,jsonb) from public,anon,authenticated;
create function public.expense_record(e public.expenses) returns jsonb language sql stable set search_path='' as $$
 select to_jsonb(e)||jsonb_build_object('shares',array(select jsonb_build_object('member_id',s.member_id,'input',s.input,'amount_idr',s.amount_idr) from public.expense_splits s where s.workspace_id=e.workspace_id and s.expense_id=e.id order by s.member_id))
$$;
revoke all on function public.expense_record(public.expenses) from public,anon;
grant execute on function public.expense_record(public.expenses) to authenticated;

create function public.record_expense_with_splits(cmd jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 ws uuid:=(cmd->>'workspaceId')::uuid; eid uuid:=(cmd->>'entityId')::uuid;
 actor uuid:=public.finance_actor(cmd); act text:=cmd->>'action'; p jsonb:=cmd->'payload';
 base int:=(cmd->>'baseVersion')::int; total bigint:=(p->>'amount_idr')::bigint;
 payer uuid:=(p->>'payer_id')::uuid; task uuid:=(p->>'task_id')::uuid; item uuid:=(p->>'logistics_item_id')::uuid;
 method text:=p->>'mode'; shares jsonb:=p->'shares'; e public.expenses; rev bigint; frozen bigint;
begin
 if actor is null then return eid; end if;
 if not public.has_workspace_role(ws,array['owner','admin','member']) then raise exception 'denied' using errcode='42501'; end if;
 select ledger_version,frozen_through into rev,frozen from public.workspaces where id=ws;
 if act in ('expense.edit','expense.void') then
  select * into e from public.expenses where workspace_id=ws and id=eid for update;
  if not found or e.created_by<>actor or e.created_revision<=frozen or e.voided then raise exception 'locked' using errcode='42501'; end if;
  if e.version is distinct from base then raise exception 'stale' using errcode='40001'; end if;
 elsif act is distinct from 'expense.create' or base is distinct from 0 then raise exception 'action' using errcode='22023'; end if;
 if act='expense.void' then
  update public.expenses set voided=true,version=version+1 where workspace_id=ws and id=eid returning * into e;
 else
  if jsonb_typeof(shares) is distinct from 'array' or jsonb_array_length(shares)<1
   or not exists(select from public.workspace_members where workspace_id=ws and id=payer and status='active')
   or (task is not null and not exists(select from public.tasks where workspace_id=ws and id=task and deleted_at is null and archived_at is null))
   or (item is not null and not exists(select from public.logistics_items where workspace_id=ws and id=item and deleted_at is null))
   or exists(select from jsonb_to_recordset(shares) s(member_id uuid,input bigint)
     where s.input is null or s.input<case when method='exact' then 0 else 1 end or s.input>1000000000000 or (method in ('equal','selected') and s.input<>1)
      or not exists(select from public.workspace_members m where m.workspace_id=ws and m.id=s.member_id and m.status='active'))
   then raise exception 'invalid participants or links' using errcode='22023'; end if;
  if act='expense.create' then
   insert into public.expenses(workspace_id,id,title,category,spent_on,amount_idr,payer_id,created_by,mode,task_id,logistics_item_id,created_revision)
    values(ws,eid,btrim(p->>'title'),btrim(p->>'category'),(p->>'spent_on')::date,total,payer,actor,method,task,item,rev+1) returning * into e;
  else
   update public.expenses set title=btrim(p->>'title'),category=btrim(p->>'category'),spent_on=(p->>'spent_on')::date,amount_idr=total,payer_id=payer,mode=method,task_id=task,logistics_item_id=item,version=version+1
    where workspace_id=ws and id=eid returning * into e;
   delete from public.expense_splits where workspace_id=ws and expense_id=eid;
  end if;
  insert into public.expense_splits(workspace_id,expense_id,member_id,input,amount_idr)
  with weights as (select member_id,input,total::numeric*input product,sum(input) over() denominator from jsonb_to_recordset(shares) s(member_id uuid,input bigint)),
  parts as (select *,div(product,nullif(denominator,0)) units,mod(product,nullif(denominator,0)) rem from weights)
  select ws,eid,member_id,input,case when method='exact' then input else units+
    case when row_number() over(order by rem desc,member_id)<=total-sum(units) over() then 1 else 0 end end from parts;
  if (select sum(amount_idr) from public.expense_splits where workspace_id=ws and expense_id=eid) is distinct from total then raise exception 'allocation mismatch' using errcode='22023'; end if;
 end if;
 if exists(select from public.ledger(ws) l join public.workspace_members m on m.workspace_id=ws and m.id=l.mid where m.status<>'active' and l.net<>0) then raise exception 'inactive balance' using errcode='23514'; end if;
 perform public.finance_commit(cmd,actor,public.expense_record(e));
 return eid;
end $$;
revoke all on function public.record_expense_with_splits(jsonb) from public,anon;
grant execute on function public.record_expense_with_splits(jsonb) to authenticated;

alter function public.workspace_download(uuid) rename to phase07_download;
create function public.workspace_download(ws uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select public.phase07_download(ws)||jsonb_build_object('ledger',w.ledger_version,'frozen',w.frozen_through,
 'expenses',array(select public.expense_record(e) from public.expenses e where e.workspace_id=ws order by spent_on desc,id),
 'audit',array(select jsonb_build_object('revision',revision,'actor',actor_id,'action',action,'id',entity_id,'at',created_at) from public.finance_audit where workspace_id=ws order by revision desc))
 from public.workspaces w where w.id=ws
$$;
revoke all on function public.workspace_download(uuid) from public,anon;
grant execute on function public.workspace_download(uuid) to authenticated;
alter table public.attachments alter column task_id drop not null,
 add column expense_id uuid,
 add constraint receipt_parent foreign key(workspace_id,expense_id) references public.expenses(workspace_id,id),
 add constraint one_parent check(num_nonnulls(task_id,expense_id)=1);
create index attachment_expense on public.attachments(workspace_id,expense_id);
alter policy members on public.attachments using(
 (task_id is not null and public.is_workspace_member(workspace_id)) or
 (expense_id is not null and public.finance_visible(workspace_id) and public.has_workspace_role(workspace_id,array['owner','admin','member'])));
create function public.receipt_allowed(ws uuid,eid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.finance_visible(ws) and exists(select from public.expenses e join public.workspace_members m on m.workspace_id=e.workspace_id and m.id=e.created_by
 join public.workspaces w on w.id=e.workspace_id where e.workspace_id=ws and e.id=eid and m.user_id=auth.uid() and not e.voided and w.archived_at is null and public.has_workspace_role(w.id,array['owner','admin','member']))
$$;
create policy receipt_read on storage.objects for select to authenticated using(
 bucket_id='workspace-files' and exists(select from public.attachments a where a.expense_id is not null and a.path=storage.objects.name));
create policy receipt_upload on storage.objects for insert to authenticated with check(
 bucket_id='workspace-files' and owner_id=auth.uid()::text and name ~ '^[0-9a-f-]{36}/expense/[0-9a-f-]{36}/[0-9a-f-]{36}-file[.](jpg|png|pdf)$'
 and exists(select from public.expenses e where e.workspace_id::text=split_part(storage.objects.name,'/',1) and e.id::text=split_part(storage.objects.name,'/',3) and public.receipt_allowed(e.workspace_id,e.id)));
create function public.link_receipt(ws uuid,eid uuid,filename text) returns void language plpgsql security definer set search_path='' as $$
declare object_path text:=ws::text||'/expense/'||eid::text||'/'||filename;
begin
 perform from public.workspaces where id=ws for update;
 if not public.receipt_allowed(ws,eid) or filename !~ '^[0-9a-f-]{36}-file[.](jpg|png|pdf)$'
 or not exists(select from storage.objects o where o.bucket_id='workspace-files' and o.name=object_path and o.owner_id=auth.uid()::text) then raise exception 'denied' using errcode='42501'; end if;
 insert into public.attachments(id,workspace_id,expense_id,author_id,name,path)
 select left(filename,36)::uuid,ws,eid,created_by,filename,object_path from public.expenses where workspace_id=ws and id=eid on conflict(path) do nothing;
end $$;
revoke all on function public.receipt_allowed(uuid,uuid),public.link_receipt(uuid,uuid,text) from public,anon;
grant execute on function public.receipt_allowed(uuid,uuid),public.link_receipt(uuid,uuid,text) to authenticated;
commit;
