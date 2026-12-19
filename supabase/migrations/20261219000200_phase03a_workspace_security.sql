-- Phase 03A, 2/2. Apply after 20261219000100_phase03a_workspace_schema.sql.
create function public.is_workspace_member(ws_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.workspace_members m join public.profiles p on p.id = m.user_id
    where m.workspace_id = ws_id and m.user_id = (select auth.uid())
      and m.status = 'active' and p.status = 'active' and p.deleted_at is null
  );
$$;
create function public.has_workspace_role(ws_id uuid, roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.workspace_members m join public.profiles p on p.id = m.user_id
    where m.workspace_id = ws_id and m.user_id = (select auth.uid())
      and m.status = 'active' and m.role = any(roles)
      and p.status = 'active' and p.deleted_at is null
  );
$$;
revoke all on function public.is_workspace_member(uuid), public.has_workspace_role(uuid,text[]) from public, anon;
grant execute on function public.is_workspace_member(uuid), public.has_workspace_role(uuid,text[]) to authenticated;

create policy workspaces_member_read on public.workspaces for select to authenticated
  using (public.is_workspace_member(id));
create policy workspace_members_member_read on public.workspace_members for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy workspace_invites_manager_read on public.workspace_invites for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','admin']));
create policy workspace_modules_member_read on public.workspace_modules for select to authenticated
  using (public.is_workspace_member(workspace_id));
-- SELECT excludes token hashes even for managers; only RPC returns the plaintext once.
revoke select on public.workspace_invites from authenticated;
grant select (id, workspace_id, role, max_uses, use_count, expires_at, revoked_at, created_by, created_at)
  on public.workspace_invites to authenticated;

create function public.phase03a_active_actor() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null or not exists (select 1 from public.profiles p
    where p.id = actor and p.status = 'active' and p.deleted_at is null) then
    raise exception 'active account required' using errcode = '42501';
  end if;
  return actor;
end; $$;
revoke all on function public.phase03a_active_actor() from public, anon, authenticated;

create function public.create_workspace(p_name text, p_description text default null,
  p_template_key text default 'general', p_timezone text default 'Asia/Jakarta') returns uuid
language plpgsql security definer set search_path = '' as $$
declare actor uuid := public.phase03a_active_actor(); ws_id uuid;
begin
  insert into public.workspaces(name, description, template_key, timezone, owner_id)
    values (p_name, p_description, p_template_key, p_timezone, actor) returning id into ws_id;
  insert into public.workspace_members(workspace_id, user_id, role)
    values (ws_id, actor, 'owner');
  -- Future modules stay disabled until their implementation phase.
  insert into public.workspace_modules(workspace_id, module_key, is_enabled)
    select ws_id, k, false from unnest(array['board','logistics','finance','budget','calendar','notes','files']) k;
  return ws_id;
end; $$;
revoke all on function public.create_workspace(text,text,text,text) from public, anon;
grant execute on function public.create_workspace(text,text,text,text) to authenticated;

create function public.create_workspace_invite(p_workspace_id uuid, p_role text default 'member',
  p_expires_at timestamptz default null, p_max_uses integer default 1) returns text
language plpgsql security definer set search_path = '' as $$
declare actor uuid := public.phase03a_active_actor(); actor_member uuid; token text;
begin
  if not public.has_workspace_role(p_workspace_id, array['owner','admin']) then
    raise exception 'workspace invite not permitted' using errcode = '42501';
  end if;
  if p_role not in ('member','viewer') or p_expires_at is null
    or p_expires_at <= now() or p_expires_at > now() + interval '30 days'
    or p_max_uses is null or p_max_uses not between 1 and 100 then
    raise exception 'invalid invite options' using errcode = '22023';
  end if;
  if not exists (select 1 from public.workspaces where id = p_workspace_id and archived_at is null and deleted_at is null) then
    raise exception 'workspace is unavailable' using errcode = '42501';
  end if;
  select id into actor_member from public.workspace_members
    where workspace_id = p_workspace_id and user_id = actor and status = 'active';
  token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.workspace_invites(workspace_id, token_hash, role, max_uses, expires_at, created_by)
    values (p_workspace_id, encode(pg_catalog.sha256(pg_catalog.decode(token, 'hex')), 'hex'),
      p_role, p_max_uses, p_expires_at, actor_member);
  return token;
end; $$;
revoke all on function public.create_workspace_invite(uuid,text,timestamptz,integer) from public, anon;
grant execute on function public.create_workspace_invite(uuid,text,timestamptz,integer) to authenticated;

create function public.accept_workspace_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare actor uuid := public.phase03a_active_actor(); inv public.workspace_invites%rowtype; existing public.workspace_members%rowtype;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid invitation' using errcode = '22023';
  end if;
  select * into inv from public.workspace_invites
    where token_hash = encode(pg_catalog.sha256(pg_catalog.decode(p_token, 'hex')), 'hex') for update;
  if not found or inv.revoked_at is not null or inv.expires_at <= now()
    or inv.use_count >= inv.max_uses or not exists
      (select 1 from public.workspaces w where w.id = inv.workspace_id and w.archived_at is null and w.deleted_at is null) then
    raise exception 'invitation unavailable' using errcode = '22023';
  end if;
  select * into existing from public.workspace_members
    where workspace_id = inv.workspace_id and user_id = actor for update;
  if found and existing.status = 'active' then
    raise exception 'already a member' using errcode = '23505';
  end if;
  if found then
    update public.workspace_members set role = inv.role, status = 'active', invited_by = inv.created_by,
      joined_at = now(), left_or_removed_at = null, updated_at = now(), version = version + 1
      where id = existing.id;
  else
    insert into public.workspace_members(workspace_id, user_id, role, invited_by)
      values (inv.workspace_id, actor, inv.role, inv.created_by);
  end if;
  update public.workspace_invites set use_count = use_count + 1 where id = inv.id;
  return inv.workspace_id;
end; $$;
revoke all on function public.accept_workspace_invite(text) from public, anon;
grant execute on function public.accept_workspace_invite(text) to authenticated;

create function public.revoke_workspace_invite(p_invite_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare inv public.workspace_invites%rowtype;
begin
  perform public.phase03a_active_actor();
  select * into inv from public.workspace_invites where id = p_invite_id for update;
  if not found or not public.has_workspace_role(inv.workspace_id, array['owner','admin']) then
    raise exception 'invitation not available' using errcode = '42501';
  end if;
  update public.workspace_invites set revoked_at = coalesce(revoked_at, now()) where id = p_invite_id;
end; $$;
revoke all on function public.revoke_workspace_invite(uuid) from public, anon;
grant execute on function public.revoke_workspace_invite(uuid) to authenticated;

create function public.change_workspace_member_role(p_workspace_id uuid, p_member_id uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare target public.workspace_members%rowtype;
begin
  perform public.phase03a_active_actor();
  perform 1 from public.workspaces where id = p_workspace_id for update;
  if not public.has_workspace_role(p_workspace_id, array['owner']) then
    raise exception 'owner required' using errcode = '42501';
  end if;
  if p_role not in ('admin','member','viewer') then
    raise exception 'invalid role' using errcode = '22023';
  end if;
  select * into target from public.workspace_members where workspace_id = p_workspace_id and id = p_member_id for update;
  if not found or target.status <> 'active' or target.role = 'owner' then
    raise exception 'active nonowner member required' using errcode = '42501';
  end if;
  update public.workspace_members set role = p_role, version = version + 1, updated_at = now() where id = p_member_id;
end; $$;
revoke all on function public.change_workspace_member_role(uuid,uuid,text) from public, anon;
grant execute on function public.change_workspace_member_role(uuid,uuid,text) to authenticated;

create function public.transfer_workspace_ownership(p_workspace_id uuid, p_successor_member_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare actor uuid := public.phase03a_active_actor(); successor public.workspace_members%rowtype;
begin
  perform 1 from public.workspaces where id = p_workspace_id and deleted_at is null for update;
  if not found or not public.has_workspace_role(p_workspace_id, array['owner']) then
    raise exception 'owner required' using errcode = '42501';
  end if;
  select * into successor from public.workspace_members
    where workspace_id = p_workspace_id and id = p_successor_member_id for update;
  if not found or successor.status <> 'active' or successor.user_id = actor then
    raise exception 'active successor required' using errcode = '22023';
  end if;
  update public.workspace_members set role = 'admin', version = version + 1, updated_at = now()
    where workspace_id = p_workspace_id and user_id = actor;
  update public.workspace_members set role = 'owner', version = version + 1, updated_at = now()
    where id = successor.id;
  update public.workspaces set owner_id = successor.user_id, version = version + 1, updated_at = now()
    where id = p_workspace_id;
end; $$;
revoke all on function public.transfer_workspace_ownership(uuid,uuid) from public, anon;
grant execute on function public.transfer_workspace_ownership(uuid,uuid) to authenticated;

create function public.remove_workspace_member(p_workspace_id uuid, p_member_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare actor uuid := public.phase03a_active_actor(); target public.workspace_members%rowtype;
begin
  perform 1 from public.workspaces where id = p_workspace_id for update;
  select * into target from public.workspace_members where workspace_id = p_workspace_id and id = p_member_id for update;
  if not found or target.status <> 'active' or target.role = 'owner' then
    raise exception 'active nonowner member required' using errcode = '42501';
  end if;
  if target.user_id = actor then
    if not public.is_workspace_member(p_workspace_id) then raise exception 'member required' using errcode = '42501'; end if;
    update public.workspace_members set status = 'left', left_or_removed_at = now(),
      version = version + 1, updated_at = now() where id = target.id;
  else
    if not public.has_workspace_role(p_workspace_id, array['owner','admin']) or target.role = 'admin' then
      raise exception 'removal not permitted' using errcode = '42501';
    end if;
    update public.workspace_members set status = 'removed', left_or_removed_at = now(),
      version = version + 1, updated_at = now() where id = target.id;
  end if;
end; $$;
revoke all on function public.remove_workspace_member(uuid,uuid) from public, anon;
grant execute on function public.remove_workspace_member(uuid,uuid) to authenticated;
