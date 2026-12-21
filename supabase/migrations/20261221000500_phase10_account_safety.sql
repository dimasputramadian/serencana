begin;
-- Keep opaque identity references for shared records. Provider cleanup is retryable.
create table public.account_erasure_jobs(
 user_id uuid primary key references public.profiles(id),
 requested_at timestamptz not null default now(), completed_at timestamptz
);
alter table public.account_erasure_jobs enable row level security;
revoke all on public.account_erasure_jobs from public,anon,authenticated;
grant select,update(completed_at) on public.account_erasure_jobs to service_role;
create or replace function public.phase02_sync_auth_email() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.email is distinct from old.email and new.email is not null then
  update public.profiles set email=lower(new.email) where id=new.id and deleted_at is null;
 end if;
 return new;
end $$;
-- Serialize membership grants with account erasure and disallow restoring an erased account.
create function public.guard_account_membership() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='active' then
  perform from public.profiles p where p.id=new.user_id and p.status='active' and p.deleted_at is null for share;
  if not found then raise exception 'inactive' using errcode='42501';end if;
 end if;
 return new;
end $$;
revoke all on function public.guard_account_membership() from public,anon,authenticated;
create trigger active_member_account before insert or update of status,user_id on public.workspace_members for each row execute function public.guard_account_membership();

create function public.erase_account(expected uuid,confirmation text) returns void language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();person public.profiles; m public.workspace_members;
begin
 if actor is null or actor is distinct from expected or not exists(select from jsonb_array_elements(auth.jwt()->'amr') a
   where a->>'method' in ('password','oauth') and (a->>'timestamp')::bigint between extract(epoch from now())-300 and extract(epoch from now()))
 then raise exception 'reauthenticate' using errcode='42501';end if;
 select * into person from public.profiles where id=actor for update;
 if not found or person.status<>'active' or person.app_role<>'user' or person.email is distinct from lower(btrim(confirmation))
 then raise exception 'confirm identity' using errcode='42501'; end if;
 for m in select * from public.workspace_members where user_id=actor order by workspace_id loop
  perform from public.workspaces where id=m.workspace_id for update;
  if exists(select from public.workspaces w where w.id=m.workspace_id and w.owner_id=actor and w.deleted_at is null)
     or public.has_exposure(m.workspace_id,m.id) then raise exception 'resolve ownership or obligations' using errcode='23514'; end if;
 end loop;
 delete from public.payment_methods pm using public.workspace_members wm where wm.user_id=actor and pm.member_id=wm.id and wm.workspace_id=pm.workspace_id;
 update public.workspace_members set status='left',version=version+1,left_or_removed_at=now(),updated_at=now()
  where user_id=actor and status='active' and role<>'owner';
 delete from public.user_preferences where user_id=actor;
 update public.profiles set email='',full_name='Deleted User',avatar_path=null,onboarding_completed_at=null,status='deleted',deleted_at=now() where id=actor;
 insert into public.account_erasure_jobs(user_id) values(actor);
end $$;
revoke all on function public.erase_account(uuid,text) from public,anon;
grant execute on function public.erase_account(uuid,text) to authenticated;
-- Deny access via old sessions after suspension or deletion, including personal inbox and avatars.
create function public.account_active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=auth.uid() and status='active' and deleted_at is null)
$$;
revoke all on function public.account_active() from public,anon;
grant execute on function public.account_active() to authenticated;
create policy active_storage_user on storage.objects as restrictive for all to authenticated
 using(bucket_id not in ('avatars','workspace-files') or public.account_active())
 with check(bucket_id not in ('avatars','workspace-files') or public.account_active());
create policy active_notifications on public.notifications as restrictive for all to authenticated using(public.is_workspace_member(workspace_id)) with check(public.is_workspace_member(workspace_id));
create function public.account_export() returns jsonb language sql stable security definer set search_path='' as $$
 with mine as (select id,workspace_id,role,status,joined_at,left_or_removed_at from public.workspace_members where user_id=auth.uid())
 select jsonb_build_object(
 'memberships',array(select to_jsonb(m) from mine m),
 'expenses',array(select to_jsonb(e) from public.expenses e join mine m on e.workspace_id=m.workspace_id where m.id in (e.created_by,e.payer_id)),
 'allocations',array(select to_jsonb(s) from public.expense_splits s join mine m on s.workspace_id=m.workspace_id and s.member_id=m.id),
 'transfers',array(select to_jsonb(s) from public.settlements s join mine m on s.workspace_id=m.workspace_id where m.id in (s.sender_id,s.recipient_id)),
 'comments',array(select to_jsonb(c)-'mentions' from public.task_comments c join mine m on m.workspace_id=c.workspace_id and m.id=c.author_id),
 'tasks',array(select to_jsonb(t) from public.tasks t join mine m on m.workspace_id=t.workspace_id and m.id=t.created_by),
 'files',array(select to_jsonb(a)-'path' from public.attachments a join mine m on m.workspace_id=a.workspace_id and m.id=a.author_id)
 ) where public.account_active()
$$;
revoke all on function public.account_export() from public,anon;
grant execute on function public.account_export() to authenticated;
commit;
