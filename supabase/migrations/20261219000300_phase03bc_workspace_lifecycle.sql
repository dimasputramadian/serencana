-- Apply once after Phase 03A. Planned modules are separate from actual availability.
begin;
alter table public.workspaces add column planned_modules text[]
  check (planned_modules <@ array['board','logistics','finance','budget','calendar','notes','files']
    and (not ('budget' = any(planned_modules)) or 'finance' = any(planned_modules)));

create or replace function public.has_workspace_role(ws_id uuid, roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select from public.workspace_members m join public.profiles p on p.id=m.user_id
    join public.workspaces w on w.id=m.workspace_id
    where m.workspace_id=ws_id and m.user_id=auth.uid() and m.status='active'
      and m.role=any(roles) and p.status='active' and p.deleted_at is null and w.deleted_at is null
  );
$$;
create or replace function public.is_workspace_member(ws_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_workspace_role(ws_id,array['owner','admin','member','viewer']);
$$;

-- Return only names for active peers. Phase 02 profile reads stay private.
create function public.workspace_roster(p_workspace_id uuid)
returns table(id uuid, user_id uuid, role text, full_name text)
language sql stable security definer set search_path = '' as $$
  select m.id,m.user_id,m.role,p.full_name from public.workspace_members m
  join public.profiles p on p.id=m.user_id
  where m.workspace_id=p_workspace_id and m.status='active'
    and public.is_workspace_member(p_workspace_id)
  order by m.joined_at,m.id;
$$;

create function public.save_workspace(p_id uuid,p_version integer,p_action text,
  p_name text default null,p_description text default null,p_template text default null,
  p_icon text default null,p_modules text[] default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := public.phase03a_active_actor();
  w public.workspaces%rowtype;
begin
  if p_action='create' and p_id is null then
    p_id := public.create_workspace(btrim(p_name),p_description,p_template);
    p_version := 1;
  elsif p_action is null or p_action not in ('edit','archive','restore','delete') then
    raise exception 'invalid action' using errcode='22023';
  end if;
  select * into w from public.workspaces where id=p_id and owner_id=actor and deleted_at is null for update;
  if not found or not public.has_workspace_role(p_id,array['owner']) then
    raise exception 'owner required' using errcode='42501';
  end if;
  if w.version is distinct from p_version then
    raise exception 'stale workspace' using errcode='40001';
  end if;
  if p_action in ('edit','create') then
    if w.archived_at is not null or p_modules is null or cardinality(p_modules)>7
      or array_position(p_modules,null) is not null or p_icon not in ('compass','mountain','home','flag','sun','book') then
      raise exception 'invalid settings' using errcode='22023';
    end if;
    update public.workspaces set name=btrim(p_name),description=p_description,template_key=p_template,
      icon=p_icon, planned_modules=p_modules,updated_at=now(),
      version=case when p_action='create' then version else version+1 end where id=p_id;
  else
    -- No finance tables yet. Expand guard before introducing obligations.
    if w.financial_locked_at is not null and p_action <> 'restore' then
      raise exception 'locked' using errcode='42501';
    end if;
    if p_action='delete' then
      if w.archived_at is null or p_name is distinct from w.name then
        raise exception 'archive and confirm name' using errcode='22023';
      end if;
      if not exists (select from jsonb_array_elements(auth.jwt()->'amr') a
          where a->>'method' in ('password','oauth')
          and (a->>'timestamp')::bigint between extract(epoch from now())-300 and extract(epoch from now())) then
        raise exception 'reauthenticate' using errcode='P0001';
      end if;
    end if;
    update public.workspaces set archived_at=case when p_action='restore' then null else now() end,
      deleted_at=case when p_action='delete' then now() end,version=version+1,updated_at=now()
      where id=p_id;
    if p_action <> 'restore' then
      update public.workspace_invites set revoked_at=now() where workspace_id=p_id and revoked_at is null;
    end if;
  end if;
  return p_id;
end;
$$;
revoke all on function public.workspace_roster(uuid),public.save_workspace(uuid,integer,text,text,text,text,text,text[]) from public,anon;
grant execute on function public.workspace_roster(uuid),public.save_workspace(uuid,integer,text,text,text,text,text,text[]) to authenticated;

-- Check the successor's account as well as the existing RPC's membership check.
create function public.phase03bc_owner_account() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.profiles where id=new.owner_id and status='active' and deleted_at is null for share;
  if not found then raise exception 'inactive successor' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function public.phase03bc_owner_account() from public,anon,authenticated;
create trigger workspace_active_successor before update of owner_id on public.workspaces
  for each row execute function public.phase03bc_owner_account();

-- Serialize redemption with removal and archive. Reuse 03A's token and use-count transaction.
alter function public.accept_workspace_invite(text) rename to phase03a_accept_invite;
revoke all on function public.phase03a_accept_invite(text) from public,anon,authenticated;
create function public.accept_workspace_invite(p_token text) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := public.phase03a_active_actor();
  inv public.workspace_invites%rowtype;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid invitation' using errcode='22023';
  end if;
  select * into inv from public.workspace_invites
    where token_hash=encode(sha256(decode(p_token,'hex')),'hex');
  perform 1 from public.workspaces where id=inv.workspace_id and archived_at is null and deleted_at is null for update;
  if not found or inv.expires_at<=clock_timestamp() or exists (
    select from public.workspace_members where workspace_id=inv.workspace_id
      and user_id=actor and left_or_removed_at>=inv.created_at
  ) then raise exception 'invitation unavailable' using errcode='22023'; end if;
  return public.phase03a_accept_invite(p_token);
end $$;
revoke all on function public.accept_workspace_invite(text) from public,anon;
grant execute on function public.accept_workspace_invite(text) to authenticated;
commit;
