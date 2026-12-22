begin;
create table public.notification_settings(
 user_id uuid primary key references public.profiles(id), reminders boolean not null default true, push_enabled boolean not null default false
);
create table public.push_subscriptions(
 endpoint text primary key check(length(endpoint) between 20 and 2048),
 user_id uuid not null references public.profiles(id), p256dh text not null, auth_key text not null,
 added_at timestamptz not null default now()
);
create table public.push_deliveries(
 notification_id uuid not null references public.notifications(id) on delete cascade,
 endpoint text not null references public.push_subscriptions(endpoint) on delete cascade,
 attempts integer not null default 0, due_at timestamptz not null default now(),
 state text not null default 'queued' check(state in ('queued','sent','failed')),
 last_status integer,primary key(notification_id,endpoint)
);
create index push_due on public.push_deliveries(due_at) where state='queued';
alter table public.notifications add column reminder_day date;
create unique index deadline_reminder_key on public.notifications(workspace_id,member_id,task_id,reminder_day) where kind='deadline';
create table public.platform_feedback(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id),
 body text not null check(length(btrim(body)) between 1 and 1200), created_at timestamptz not null default now()
);
create table public.platform_audit(
 id uuid primary key default gen_random_uuid(), actor_id uuid not null references public.profiles(id),
 target_id uuid not null references public.profiles(id), action text not null, at timestamptz not null default now()
);
do $$ declare rel text; begin
 foreach rel in array array['notification_settings','push_subscriptions','push_deliveries','platform_feedback','platform_audit'] loop
  execute format('alter table public.%I enable row level security',rel);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',rel);
 end loop;
end $$;
grant select on public.notification_settings to authenticated;
create policy my_notification_settings on public.notification_settings for select to authenticated
 using(user_id=auth.uid() and public.account_active());

create function public.save_notification_settings(reminders boolean,push_enabled boolean) returns void
 language plpgsql security definer set search_path='' as $$
begin
 if not public.account_active() then raise exception 'denied' using errcode='42501';end if;
 insert into public.notification_settings values(auth.uid(),reminders,push_enabled)
 on conflict(user_id) do update set reminders=excluded.reminders,push_enabled=excluded.push_enabled;
end $$;
create function public.update_push_subscription(url text,key text,secret text,remove boolean) returns void
 language plpgsql security definer set search_path='' as $$
begin
 if not public.account_active() then raise exception 'denied' using errcode='42501';end if;
 if remove then
  delete from public.push_subscriptions where user_id=auth.uid() and endpoint=url;
 elsif url is not null and length(url)<=2048 and url ~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|([a-z0-9-]+[.])?web[.]push[.]apple[.]com)/[^[:space:]]+$'
   and key ~ '^[A-Za-z0-9_-]{87}$' and secret ~ '^[A-Za-z0-9_-]{22}$' then
  insert into public.push_subscriptions values(url,auth.uid(),key,secret,now())
   on conflict(endpoint) do update set p256dh=excluded.p256dh,auth_key=excluded.auth_key
   where push_subscriptions.user_id=auth.uid();
  if not found then raise exception 'endpoint registered' using errcode='42501';end if;
 else raise exception 'invalid subscription' using errcode='22023'; end if;
end $$;
create function public.my_push_status() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'devices',(select count(*) from public.push_subscriptions where user_id=auth.uid()),
  'sent',count(*) filter(where d.state='sent'),'failed',count(*) filter(where d.state='failed'))
 from public.push_deliveries d join public.push_subscriptions s using(endpoint)
 where s.user_id=auth.uid() and public.account_active()
$$;
create function public.enqueue_push() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.push_deliveries(notification_id,endpoint)
  select new.id,s.endpoint from public.push_subscriptions s
  join public.workspace_members m on m.user_id=s.user_id and m.workspace_id=new.workspace_id and m.id=new.member_id
  join public.notification_settings n on n.user_id=s.user_id and n.push_enabled;
 return new;
end $$;
create trigger notification_push after insert on public.notifications for each row execute function public.enqueue_push();
create function public.schedule_deadline_reminders() returns integer language plpgsql security definer set search_path='' as $$
declare added integer;
begin
 insert into public.notifications(workspace_id,member_id,task_id,kind,reminder_day)
 select t.workspace_id,m.id,t.id,'deadline',t.due_date
 from public.tasks t join public.workspaces w on w.id=t.workspace_id
 join public.task_assignees a on a.workspace_id=t.workspace_id and a.task_id=t.id
 join public.workspace_members m on m.workspace_id=a.workspace_id and m.id=a.member_id
 join public.profiles p on p.id=m.user_id and p.status='active' and p.deleted_at is null
 join public.workspace_modules mod on mod.workspace_id=w.id and mod.module_key='board' and mod.is_enabled
 join public.board_columns col on col.workspace_id=t.workspace_id and col.id=t.column_id and not col.is_completed
 left join public.notification_settings settings on settings.user_id=m.user_id
 where t.deleted_at is null and t.archived_at is null and w.deleted_at is null and w.archived_at is null and m.status='active'
 and coalesce(settings.reminders,true) and t.due_date between (now() at time zone w.timezone)::date and (now() at time zone w.timezone)::date+1
 on conflict do nothing;
 get diagnostics added=row_count; return added;
end $$;
create function public.claim_push_deliveries() returns table(notification_id uuid,endpoint text,p256dh text,auth_key text,attempts int)
 language sql security definer set search_path='' as $$
 with chosen as (
 select d.notification_id,d.endpoint from public.push_deliveries d join public.push_subscriptions s using(endpoint)
 join public.notification_settings n on n.user_id=s.user_id and n.push_enabled
 join public.profiles p on p.id=s.user_id and p.status='active' and p.deleted_at is null
 join public.notifications notice on notice.id=d.notification_id
 join public.workspace_members m on m.workspace_id=notice.workspace_id and m.id=notice.member_id and m.user_id=s.user_id and m.status='active'
 join public.workspaces w on w.id=m.workspace_id and w.deleted_at is null and w.archived_at is null
 where d.state='queued' and d.due_at<=now() and d.attempts<5
 order by d.due_at limit 15 for update of d skip locked
 ), claimed as (
 update public.push_deliveries d set attempts=d.attempts+1,due_at=now()+interval '5 minutes'
 from chosen c where d.notification_id=c.notification_id and d.endpoint=c.endpoint
 returning d.notification_id,d.endpoint,d.attempts
 )
 select c.notification_id,c.endpoint,s.p256dh,s.auth_key,c.attempts from claimed c join public.push_subscriptions s using(endpoint)
$$;
create function public.record_push_result(nid uuid,url text,attempt int,result int) returns void
 language plpgsql security definer set search_path='' as $$
begin
 update public.push_deliveries set last_status=result,
  state=case when result between 200 and 299 then 'sent' when result in (404,410) or attempts>=5 then 'failed' else 'queued' end,
  due_at=now()+make_interval(mins=>greatest(1,attempts)*5)
 where notification_id=nid and endpoint=url and attempts=attempt and state='queued';
end $$;

create function public.retire_notification_devices() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 if new.deleted_at is not null then
  delete from public.push_subscriptions where user_id=new.id;
  delete from public.notification_settings where user_id=new.id;
 end if;
 return new;
end $$;
revoke all on function public.retire_notification_devices() from public,anon,authenticated;
create trigger retire_notification_devices after update of deleted_at on public.profiles
 for each row execute function public.retire_notification_devices();

create function public.platform_allowed() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=auth.uid() and status='active' and deleted_at is null and app_role in ('admin','super_admin'))
$$;
create function public.submit_feedback(message text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform from public.profiles where id=auth.uid() and status='active' and deleted_at is null for update;
 if not found or exists(select from public.platform_feedback where user_id=auth.uid() and created_at>now()-interval '1 minute') then
  raise exception 'unavailable' using errcode='42501';
 end if;
 insert into public.platform_feedback(user_id,body) values(auth.uid(),btrim(message));
end $$;
create function public.platform_overview() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.platform_allowed() then raise exception 'denied' using errcode='42501';end if;
 return jsonb_build_object(
  'accounts',(select count(*) from public.profiles where deleted_at is null),
  'active30',(select count(*) from public.profiles where created_at>now()-interval '30 days' and deleted_at is null),
  'workspaces',(select count(*) from public.workspaces where deleted_at is null),
  'files',(select count(*) from storage.objects where bucket_id='workspace-files'),
  'storage_bytes',(select coalesce(sum(case when to_jsonb(o)->'metadata'->>'size' ~ '^[0-9]{1,16}$' then (to_jsonb(o)->'metadata'->>'size')::numeric else 0 end),0) from storage.objects o where bucket_id='workspace-files'),
  'push_queued',(select count(*) from public.push_deliveries where state='queued'),
  'push_failed',(select count(*) from public.push_deliveries where state='failed'),
  'feedback',array(select jsonb_build_object('body',body,'at',created_at) from public.platform_feedback order by created_at desc limit 25),
  'audit',array(select jsonb_build_object('action',action,'target',target_id,'at',at) from public.platform_audit order by at desc limit 25)
 );
end $$;
create function public.platform_accounts(before_id uuid default null) returns table(id uuid,email text,status text)
 language plpgsql stable security definer set search_path='' as $$
begin
 if not public.platform_allowed() then raise exception 'denied' using errcode='42501';end if;
 return query select p.id,p.email,p.status from public.profiles p
 where p.app_role='user' and p.deleted_at is null and (before_id is null or p.id>before_id) order by p.id limit 40;
end $$;
create function public.platform_set_status(target uuid,next_status text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.platform_allowed() or target=auth.uid() or next_status not in ('suspended','active') then raise exception 'denied' using errcode='42501';end if;
 update public.profiles set status=next_status where id=target and deleted_at is null and app_role='user' and status in ('active','suspended') and status<>next_status;
 if not found then raise exception 'invalid status' using errcode='22023';end if;
 insert into public.platform_audit(actor_id,target_id,action) values(auth.uid(),target,next_status);
end $$;

revoke all on function public.enqueue_push(),public.schedule_deadline_reminders(),public.claim_push_deliveries(),public.record_push_result(uuid,text,int,int) from public,anon,authenticated;
grant execute on function public.schedule_deadline_reminders(),public.claim_push_deliveries(),public.record_push_result(uuid,text,int,int) to service_role;
revoke all on function public.save_notification_settings(boolean,boolean),public.update_push_subscription(text,text,text,boolean),public.my_push_status(),public.platform_allowed(),public.submit_feedback(text),public.platform_overview(),public.platform_accounts(uuid),public.platform_set_status(uuid,text) from public,anon;
grant execute on function public.save_notification_settings(boolean,boolean),public.update_push_subscription(text,text,text,boolean),public.my_push_status(),public.platform_allowed(),public.submit_feedback(text),public.platform_overview(),public.platform_accounts(uuid),public.platform_set_status(uuid,text) to authenticated;
commit;
