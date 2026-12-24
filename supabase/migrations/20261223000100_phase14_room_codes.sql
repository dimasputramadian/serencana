begin;

create table public.room_code_attempts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  window_started_at timestamptz not null,
  attempts integer not null check (attempts between 1 and 5)
);
alter table public.room_code_attempts enable row level security;
revoke all on public.room_code_attempts from public, anon, authenticated;

-- Both types of invite acquire the workspace and invite locks in the same order.
create function public.redeem_workspace_invite(invite_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := public.phase03a_active_actor();
  inv public.workspace_invites%rowtype;
  existing public.workspace_members%rowtype;
begin
  select * into inv from public.workspace_invites where id = invite_id;
  perform 1 from public.workspaces
    where id = inv.workspace_id and archived_at is null and deleted_at is null for update;
  if not found then
    raise exception 'invitation unavailable' using errcode = '22023';
  end if;
  select * into inv from public.workspace_invites where id = invite_id for update;
  if not found or inv.revoked_at is not null or inv.expires_at <= clock_timestamp()
    or inv.use_count >= inv.max_uses then
    raise exception 'invitation unavailable' using errcode = '22023';
  end if;
  select * into existing from public.workspace_members
    where workspace_id = inv.workspace_id and user_id = actor for update;
  if found then
    if existing.status = 'active' then
      raise exception 'already a member' using errcode = '23505';
    end if;
    if existing.left_or_removed_at >= inv.created_at then
      raise exception 'invitation unavailable' using errcode = '22023';
    end if;
    update public.workspace_members set role = inv.role, status = 'active',
      invited_by = inv.created_by, joined_at = now(), left_or_removed_at = null,
      updated_at = now(), version = version + 1 where id = existing.id;
  else
    insert into public.workspace_members(workspace_id, user_id, role, invited_by)
      values (inv.workspace_id, actor, inv.role, inv.created_by);
  end if;
  update public.workspace_invites set use_count = use_count + 1 where id = inv.id;
  return inv.workspace_id;
end $$;
revoke all on function public.redeem_workspace_invite(uuid) from public, anon, authenticated;

create or replace function public.accept_workspace_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare invite_id uuid;
begin
  perform public.phase03a_active_actor();
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid invitation' using errcode = '22023';
  end if;
  select id into invite_id from public.workspace_invites
    where token_hash = encode(sha256(decode(p_token, 'hex')), 'hex');
  return public.redeem_workspace_invite(invite_id);
end $$;

create function public.create_workspace_invite_with_code(
  p_workspace_id uuid, p_role text, p_expires_at timestamptz, p_max_uses integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  token text;
  code text := right(replace(gen_random_uuid()::text, '-', ''), 16);
begin
  perform 1 from public.workspaces where id = p_workspace_id for update;
  token := public.create_workspace_invite(
    p_workspace_id, p_role, p_expires_at, p_max_uses
  );
  update public.workspace_invites set room_code_hash = encode(sha256(decode(code, 'hex')), 'hex')
    where workspace_id = p_workspace_id
      and token_hash = encode(sha256(decode(token, 'hex')), 'hex');
  return jsonb_build_object('token', token, 'code', upper(code));
end $$;
revoke all on function public.create_workspace_invite_with_code(uuid,text,timestamptz,integer) from public, anon;
grant execute on function public.create_workspace_invite_with_code(uuid,text,timestamptz,integer) to authenticated;

create function public.accept_workspace_room_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := public.phase03a_active_actor();
  attempted_at timestamptz := clock_timestamp();
  invite_id uuid;
begin
  insert into public.room_code_attempts as rate(user_id, window_started_at, attempts)
    values (actor, attempted_at, 1)
    on conflict (user_id) do update
      set window_started_at = case when rate.window_started_at <= attempted_at - interval '15 minutes'
        then attempted_at else rate.window_started_at end,
      attempts = case when rate.window_started_at <= attempted_at - interval '15 minutes'
        then 1 else rate.attempts + 1 end
      where rate.attempts < 5 or rate.window_started_at <= attempted_at - interval '15 minutes';
  if not found then
    return jsonb_build_object('error', 'rateLimited');
  end if;

  -- Return a normal result for invalid or exhausted codes so the attempt persists.
  if p_code is null or p_code !~ '^[0-9a-fA-F]{16}$' then
    return jsonb_build_object('error', 'invalid');
  end if;
  select id into invite_id from public.workspace_invites
    where room_code_hash = encode(sha256(decode(p_code, 'hex')), 'hex') and revoked_at is null;
  begin
    return jsonb_build_object('workspace', public.redeem_workspace_invite(invite_id));
  exception when invalid_parameter_value or unique_violation then
    return jsonb_build_object('error', 'invalid');
  end;
end $$;
revoke all on function public.accept_workspace_room_code(text) from public, anon;
grant execute on function public.accept_workspace_room_code(text) to authenticated;

commit;
