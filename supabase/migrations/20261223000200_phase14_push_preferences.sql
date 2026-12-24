begin;

create or replace function public.claim_push_deliveries()
returns table(notification_id uuid, endpoint text, p256dh text, auth_key text, attempts int)
language sql security definer set search_path = '' as $$
  with chosen as (
    select d.notification_id, d.endpoint
    from public.push_deliveries d
    join public.push_subscriptions s using (endpoint)
    join public.notification_settings n on n.user_id = s.user_id and n.push_enabled
    join public.profiles p on p.id = s.user_id and p.status = 'active' and p.deleted_at is null
    join public.notifications notice on notice.id = d.notification_id
    join public.workspace_members m on m.workspace_id = notice.workspace_id
      and m.id = notice.member_id and m.user_id = s.user_id and m.status = 'active'
    join public.workspaces w on w.id = m.workspace_id and w.deleted_at is null and w.archived_at is null
    where d.state = 'queued' and d.due_at <= now() and d.attempts < 5
      and (notice.kind <> 'deadline' or (
        n.reminders and notice.reminder_day >= (now() at time zone w.timezone)::date
      ))
    order by d.due_at, d.notification_id, d.endpoint
    limit 15 for update of d skip locked
  ), claimed as (
    update public.push_deliveries d set attempts = d.attempts + 1, due_at = now() + interval '5 minutes'
    from chosen c where d.notification_id = c.notification_id and d.endpoint = c.endpoint
    returning d.notification_id, d.endpoint, d.attempts
  )
  select c.notification_id, c.endpoint, s.p256dh, s.auth_key, c.attempts
  from claimed c join public.push_subscriptions s using (endpoint)
$$;

commit;
