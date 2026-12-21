begin;
create table public.workspace_changes(
 workspace_id uuid primary key references public.workspaces(id) on delete cascade,
 revision bigint not null default 1, changed_at timestamptz not null default now()
);
alter table public.workspace_changes enable row level security;
revoke all on public.workspace_changes from public,anon,authenticated;
grant select on public.workspace_changes to authenticated;
create policy workspace_subscriber on public.workspace_changes for select to authenticated
 using(public.is_workspace_member(workspace_id));

create function public.signal_workspace() returns trigger language plpgsql security definer set search_path='' as $$
declare ws uuid;
begin
 if tg_table_name='workspaces' then ws:=new.id; else ws:=new.workspace_id; end if;
 insert into public.workspace_changes(workspace_id) values(ws)
 on conflict(workspace_id) do update set revision=public.workspace_changes.revision+1,changed_at=clock_timestamp();
 return new;
end $$;
revoke all on function public.signal_workspace() from public,anon,authenticated;
create trigger workspace_activity_signal after insert on public.activity_logs for each row execute function public.signal_workspace();
create trigger workspace_members_signal after insert or update on public.workspace_members for each row execute function public.signal_workspace();
create trigger workspace_settings_signal after update on public.workspaces for each row execute function public.signal_workspace();

alter publication supabase_realtime add table public.workspace_changes;
create function public.workspace_topic() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.workspace_members m where m.user_id=auth.uid() and m.status='active'
 and 'workspace:'||m.workspace_id::text=realtime.topic() and public.is_workspace_member(m.workspace_id));
$$;
revoke all on function public.workspace_topic() from public,anon;
grant execute on function public.workspace_topic() to authenticated;
create policy workspace_presence_read on realtime.messages for select to authenticated
 using(extension='presence' and public.workspace_topic());
create policy workspace_presence_write on realtime.messages for insert to authenticated
 with check(extension='presence' and public.workspace_topic());

create function public.workspace_download(ws uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',w.id,'name',w.name,'archived',w.archived_at is not null,
  'members',array(select to_jsonb(m) from public.workspace_roster(ws) m),
  'enabled',array(select module_key from public.workspace_modules where workspace_id=ws and is_enabled),
  'boards',array(select public.board_snapshot(ws,b.id) from public.boards b where b.workspace_id=ws order by b.created_at),
  'revision',coalesce((select revision from public.workspace_changes where workspace_id=ws),0))
 from public.workspaces w where w.id=ws and w.deleted_at is null;
$$;
revoke all on function public.workspace_download(uuid) from public,anon;
grant execute on function public.workspace_download(uuid) to authenticated;
-- Bind queued commands to the account that composed them even across cookie changes.
alter function public.board_write(jsonb) rename to phase05_write;
revoke all on function public.phase05_write(jsonb) from public,anon,authenticated;
create function public.board_write(cmd jsonb) returns uuid language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.uid() is distinct from (cmd->>'accountId')::uuid then raise exception 'account changed' using errcode='42501'; end if;
 return public.phase05_write(cmd);
end $$;
revoke all on function public.board_write(jsonb) from public,anon;
grant execute on function public.board_write(jsonb) to authenticated;
commit;
