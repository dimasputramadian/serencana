begin;
create table public.settlements(
 workspace_id uuid not null references public.workspaces(id),id uuid not null,
 sender_id uuid not null,recipient_id uuid not null,amount_idr bigint not null check(amount_idr between 1 and 1000000000000),
 status text not null default 'pending' check(status in ('pending','submitted','confirmed','cancelled','rejected')),
 version int not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 primary key(workspace_id,id),check(sender_id<>recipient_id),
 foreign key(workspace_id,sender_id) references public.workspace_members(workspace_id,id),
 foreign key(workspace_id,recipient_id) references public.workspace_members(workspace_id,id)
);
create index settlement_sender on public.settlements(workspace_id,sender_id,status);
create index settlement_recipient on public.settlements(workspace_id,recipient_id,status);
create table public.payment_methods(
 workspace_id uuid not null,member_id uuid not null,details text not null check(length(details) between 1 and 180),
 primary key(workspace_id,member_id),foreign key(workspace_id,member_id) references public.workspace_members(workspace_id,id)
);
alter table public.settlements enable row level security;
alter table public.payment_methods enable row level security;
revoke all on public.settlements,public.payment_methods from public,anon,authenticated;
grant select on public.settlements to authenticated;
create policy settlement_read on public.settlements for select to authenticated using(public.finance_visible(workspace_id));

alter function public.ledger(uuid) rename to expense_net;
create function public.ledger(ws uuid) returns table(mid uuid,net numeric) language sql stable set search_path='' as $$
 select person,sum(n) from (
 select mid person,net n from public.expense_net(ws)
 union all select sender_id,amount_idr from public.settlements where workspace_id=ws and status='confirmed'
 union all select recipient_id,-amount_idr from public.settlements where workspace_id=ws and status='confirmed'
 ) entries group by person
$$;
create or replace function public.has_exposure(ws uuid,person uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.ledger(ws) where (person is null or mid=person) and net<>0)
 or exists(select from public.settlements where workspace_id=ws and status in ('pending','submitted') and (person is null or person in (sender_id,recipient_id)))
$$;
create function public.available_transfer(ws uuid,sender uuid,recipient uuid,ignored uuid) returns numeric language sql stable set search_path='' as $$
 with balances as (select * from public.ledger(ws)),reserved as (
 select * from public.settlements where workspace_id=ws and status='submitted' and id is distinct from ignored)
 select greatest(0,least(
 -coalesce((select net from balances where mid=sender),0)-coalesce((select sum(amount_idr) from reserved where sender_id=sender),0),
 coalesce((select net from balances where mid=recipient),0)-coalesce((select sum(amount_idr) from reserved where recipient_id=recipient),0)))
$$;
revoke all on function public.ledger(uuid),public.available_transfer(uuid,uuid,uuid,uuid) from public,anon,authenticated;

create function public.settlement_write(cmd jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare ws uuid:=(cmd->>'workspaceId')::uuid; sid uuid:=(cmd->>'entityId')::uuid; actor uuid:=public.finance_actor(cmd);
 p jsonb:=cmd->'payload'; act text:=cmd->>'action'; s public.settlements; rev bigint; dest text;
begin
 if actor is null then return sid; end if;
 select ledger_version into rev from public.workspaces where id=ws;
 if act='settlement.propose' then
  if (cmd->>'baseVersion')::bigint is distinct from rev then raise exception 'refresh proposal' using errcode='40001'; end if;
  s.sender_id:=actor;s.recipient_id:=(p->>'recipient_id')::uuid;s.amount_idr:=(p->>'amount_idr')::bigint;
  if actor=s.recipient_id or not exists(select from public.workspace_members where workspace_id=ws and id=s.recipient_id and status='active') then raise exception 'recipient' using errcode='22023'; end if;
  if exists(select from public.settlements where workspace_id=ws and sender_id=actor and recipient_id=s.recipient_id and status in ('pending','submitted')) then raise exception 'open transfer' using errcode='23505';end if;
  if s.amount_idr>public.available_transfer(ws,actor,s.recipient_id,null) then raise exception 'excess' using errcode='23514';end if;
  insert into public.settlements(workspace_id,id,sender_id,recipient_id,amount_idr) values(ws,sid,actor,s.recipient_id,s.amount_idr) returning * into s;
 else
  select * into s from public.settlements where workspace_id=ws and id=sid for update;
  if not found or act is null or not (
   (actor=s.sender_id and act='settlement.submit' and s.status='pending')
   or (actor=s.sender_id and act='settlement.cancel' and s.status in ('pending','submitted'))
   or (actor=s.recipient_id and act in ('settlement.confirm','settlement.reject') and s.status='submitted'))
   then raise exception 'invalid transition' using errcode='42501';end if;
  if (cmd->>'baseVersion')::int is distinct from s.version then raise exception 'changed' using errcode='40001';end if;
  if act in ('settlement.submit','settlement.confirm') then
   if s.amount_idr>public.available_transfer(ws,s.sender_id,s.recipient_id,sid) then raise exception 'reconcile' using errcode='23514';end if;
   if act='settlement.submit' then
    update public.workspaces set frozen_through=rev where id=ws;
   end if;
  end if;
  dest:=case act when 'settlement.submit' then 'submitted' when 'settlement.cancel' then 'cancelled' when 'settlement.confirm' then 'confirmed' else 'rejected' end;
  update public.settlements set status=dest,version=version+1,updated_at=now() where workspace_id=ws and id=sid returning * into s;
 end if;
 perform public.finance_commit(cmd,actor,to_jsonb(s));
 return sid;
end $$;

-- Never include payment details in downloads, public views, logs or audit payloads.
create function public.payment_details(ws uuid,person uuid,change_to text default null) returns text language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
 if not public.finance_visible(ws) then raise exception 'denied' using errcode='42501';end if;
 select id into actor from public.workspace_members where user_id=auth.uid() and workspace_id=ws and status='active';
 if change_to is not null then
  perform from public.workspaces where id=ws and archived_at is null for update;
  if not found or actor is distinct from person or not public.finance_visible(ws) then raise exception 'denied' using errcode='42501';end if;
  delete from public.payment_methods where workspace_id=ws and member_id=person;
  if btrim(change_to)<>'' then insert into public.payment_methods values(ws,person,btrim(change_to));end if;
 elsif person is distinct from actor and not exists(select from public.settlements s where s.workspace_id=ws and s.sender_id=actor and s.recipient_id=person and s.status='pending' and s.amount_idr<=public.available_transfer(ws,actor,person,null)) then
  raise exception 'denied' using errcode='42501';
 end if;
 return (select details from public.payment_methods where workspace_id=ws and member_id=person);
end $$;
revoke all on function public.settlement_write(jsonb),public.payment_details(uuid,uuid,text) from public,anon;
grant execute on function public.settlement_write(jsonb),public.payment_details(uuid,uuid,text) to authenticated;
alter function public.workspace_download(uuid) rename to phase08_download;
create function public.workspace_download(ws uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select public.phase08_download(ws)||jsonb_build_object('settlements',array(select to_jsonb(s) from public.settlements s where workspace_id=ws order by created_at desc,id))
$$;
revoke all on function public.workspace_download(uuid) from public,anon;
grant execute on function public.workspace_download(uuid) to authenticated;
alter table public.attachments drop constraint one_parent,add column settlement_id uuid,
 add constraint proof_parent foreign key(workspace_id,settlement_id) references public.settlements(workspace_id,id),
 add constraint one_parent check(num_nonnulls(task_id,expense_id,settlement_id)=1);
create index proof_settlement on public.attachments(workspace_id,settlement_id);
create function public.proof_access(ws uuid,sid uuid,writing boolean) returns boolean language sql stable security definer set search_path='' as $$
 select public.finance_visible(ws) and exists(select from public.settlements s join public.workspace_members m on m.workspace_id=s.workspace_id and m.id in (s.sender_id,s.recipient_id)
 join public.workspaces w on w.id=s.workspace_id where s.workspace_id=ws and s.id=sid and m.user_id=auth.uid() and m.status='active'
 and (not writing or (s.sender_id=m.id and s.status in ('pending','submitted') and w.archived_at is null)))
$$;
create policy proof_parties on public.attachments for select to authenticated using(settlement_id is not null and public.proof_access(workspace_id,settlement_id,false));
create policy proof_read on storage.objects for select to authenticated using(bucket_id='workspace-files' and exists(select from public.attachments a where a.settlement_id is not null and a.path=storage.objects.name));
create policy proof_upload on storage.objects for insert to authenticated with check(
 bucket_id='workspace-files' and owner_id=auth.uid()::text and name ~ '^[0-9a-f-]{36}/settlement/[0-9a-f-]{36}/[0-9a-f-]{36}-file[.](jpg|png|pdf)$'
 and exists(select from public.settlements s where s.workspace_id::text=split_part(storage.objects.name,'/',1) and s.id::text=split_part(storage.objects.name,'/',3) and public.proof_access(s.workspace_id,s.id,true)));
create function public.link_proof(ws uuid,eid uuid,filename text) returns void language plpgsql security definer set search_path='' as $$
declare object_path text:=ws::text||'/settlement/'||eid::text||'/'||filename;
begin
 perform from public.workspaces where id=ws for update;
 if not public.proof_access(ws,eid,true) or filename !~ '^[0-9a-f-]{36}-file[.](jpg|png|pdf)$'
 or not exists(select from storage.objects o where o.bucket_id='workspace-files' and o.name=object_path and o.owner_id=auth.uid()::text) then raise exception 'denied' using errcode='42501'; end if;
 insert into public.attachments(id,workspace_id,settlement_id,author_id,name,path)
 select left(filename,36)::uuid,ws,eid,sender_id,filename,object_path from public.settlements where workspace_id=ws and id=eid on conflict(path) do nothing;
end $$;
revoke all on function public.proof_access(uuid,uuid,boolean),public.link_proof(uuid,uuid,text) from public,anon;
grant execute on function public.proof_access(uuid,uuid,boolean),public.link_proof(uuid,uuid,text) to authenticated;
commit;
