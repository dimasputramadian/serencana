begin;

create table public.advanced_feature_flags (
  feature text primary key check (feature in ('reports','receipt_ocr','templates','dependencies','recurrence')),
  enabled boolean not null default false,
  premium_only boolean not null default true,
  monthly_limit integer check (monthly_limit > 0)
);
insert into public.advanced_feature_flags(feature)
values ('reports'), ('receipt_ocr'), ('templates'), ('dependencies'), ('recurrence');

create table public.workspace_plans (
  workspace_id uuid primary key references public.workspaces(id),
  plan text not null check (plan in ('free','premium')),
  expires_at timestamptz
);

create table public.advanced_usage (
  workspace_id uuid not null references public.workspaces(id),
  feature text not null references public.advanced_feature_flags(feature),
  period_start date not null,
  used bigint not null check (used > 0),
  primary key (workspace_id, feature, period_start)
);

alter table public.advanced_feature_flags enable row level security;
alter table public.workspace_plans enable row level security;
alter table public.advanced_usage enable row level security;
revoke all on public.advanced_feature_flags, public.workspace_plans, public.advanced_usage from public, anon, authenticated;

create function public.advanced_feature_enabled(ws uuid, feature_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.advanced_feature_flags f
    where f.feature = feature_key and f.enabled and (
      not f.premium_only or exists (
        select from public.workspace_plans p
        where p.workspace_id = ws and p.plan = 'premium'
          and (p.expires_at is null or p.expires_at > now())
      )
    )
  )
$$;
revoke all on function public.advanced_feature_enabled(uuid,text) from public, anon, authenticated;

create function public.workspace_advanced_access(ws uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.is_workspace_member(ws) then jsonb_build_object(
    'plan', case when exists (
      select from public.workspace_plans p where p.workspace_id = ws and p.plan = 'premium'
        and (p.expires_at is null or p.expires_at > now())
    ) then 'premium' else 'free' end,
    'features', coalesce((
      select jsonb_agg(f.feature order by f.feature) from public.advanced_feature_flags f
      where public.advanced_feature_enabled(ws, f.feature)
    ), '[]'::jsonb)
  ) end
$$;
revoke all on function public.workspace_advanced_access(uuid) from public, anon;
grant execute on function public.workspace_advanced_access(uuid) to authenticated;

create function public.consume_ocr_usage(ws uuid, actor uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  quota integer;
  period date := date_trunc('month', now() at time zone 'UTC')::date;
begin
  if not public.advanced_feature_enabled(ws, 'receipt_ocr') or not exists (
    select from public.workspace_members m
    join public.profiles p on p.id = m.user_id and p.deleted_at is null and p.status = 'active'
    join public.workspaces w on w.id = m.workspace_id and w.archived_at is null and w.deleted_at is null
    join public.workspace_modules f on f.workspace_id = w.id and f.module_key = 'finance' and f.is_enabled
    where m.workspace_id = ws and m.user_id = actor and m.status = 'active'
      and m.role in ('owner','admin','member')
  ) then
    raise exception 'OCR unavailable' using errcode = '42501';
  end if;
  select monthly_limit into quota from public.advanced_feature_flags where feature = 'receipt_ocr';
  if quota is null then return false; end if;
  insert into public.advanced_usage as usage(workspace_id, feature, period_start, used)
    values (ws, 'receipt_ocr', period, 1)
    on conflict (workspace_id, feature, period_start) do update
    set used = usage.used + 1 where usage.used < quota;
  return found;
end $$;
revoke all on function public.consume_ocr_usage(uuid,uuid) from public, anon, authenticated;
grant execute on function public.consume_ocr_usage(uuid,uuid) to service_role;

commit;
