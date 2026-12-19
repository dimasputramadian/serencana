-- Phase 04, 2 of 2. Fixed precision base-62 fractions under C collation.
begin;
create function public.phase04_rank(n numeric) returns text language plpgsql immutable set search_path='' as $$
declare out_rank text:='';
begin
  for i in 1..32 loop
    out_rank:=substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',mod(n,62)::int+1,1)||out_rank;
    n:=div(n,62);
  end loop;
  return out_rank;
end $$;
create function public.phase04_value(r text) returns numeric language plpgsql immutable set search_path='' as $$
declare n numeric:=0;
begin
  for i in 1..32 loop
    n:=n*62+strpos('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',substr(r,i,1))-1;
  end loop;
  return n;
end $$;

-- Called under the workspace lock. Null column denotes column ordering.
create function public.phase04_gap(ws uuid,b uuid,col uuid,moving uuid,anchor uuid)
returns text language plpgsql set search_path='' as $$
declare
  ceiling_rank numeric:=power(62::numeric,32)-1;
  lo numeric; hi numeric; ids uuid[]; ranks text[]; idx int; total int;
begin
  if col is null then
    select array_agg(id order by position,id),array_agg(position order by position,id) into ids,ranks
      from public.board_columns where workspace_id=ws and board_id=b and id<>moving;
  else
    select array_agg(id order by position,id),array_agg(position order by position,id) into ids,ranks
      from public.tasks where workspace_id=ws and board_id=b and column_id=col and id<>moving and deleted_at is null;
  end if;
  total:=coalesce(cardinality(ids),0);
  idx:=case when anchor is null then total+1 else array_position(ids,anchor) end;
  if idx is null then raise exception 'invalid neighbor' using errcode='22023'; end if;
  lo:=case when idx=1 then 0 else public.phase04_value(ranks[idx-1]) end;
  hi:=case when idx>total then ceiling_rank else public.phase04_value(ranks[idx]) end;
  if hi-lo<=1 then
    -- Re-space the affected list only when the next fraction would require digit 33.
    for i in 1..total loop
      if col is null then
        update public.board_columns set position=public.phase04_rank(div(ceiling_rank*i,total+1))
          where workspace_id=ws and id=ids[i];
      else
        update public.tasks set position=public.phase04_rank(div(ceiling_rank*i,total+1))
          where workspace_id=ws and id=ids[i];
      end if;
    end loop;
    lo:=div(ceiling_rank*(idx-1),total+1);
    hi:=div(ceiling_rank*idx,total+1);
  end if;
  return public.phase04_rank(div(lo+hi,2));
end $$;
revoke all on function public.phase04_rank(numeric),public.phase04_value(text),
  public.phase04_gap(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;

create function public.board_write(cmd jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  ws uuid:=(cmd->>'workspaceId')::uuid;
  b uuid:=(cmd->>'boardId')::uuid;
  target uuid:=(cmd->>'entityId')::uuid;
  op uuid:=(cmd->>'operationId')::uuid;
  action_name text:=cmd->>'action';
  payload jsonb:=cmd->'payload';
  col uuid:=(payload->>'columnId')::uuid;
  anchor uuid:=(payload->>'before')::uuid;
  actor uuid; digest bytea:=sha256(convert_to(cmd::text,'UTF8'));
  receipt public.board_operations%rowtype;
  current_task public.tasks%rowtype;
  new_rank text; item uuid; title text:=btrim(payload->>'name');
begin
  perform 1 from public.workspaces where id=ws and archived_at is null and deleted_at is null
    and public.has_workspace_role(ws,array['owner','admin','member']) for update;
  if not found or not public.has_workspace_role(ws,array['owner','admin','member'])
    or not exists(select from public.workspace_modules where workspace_id=ws and module_key='board' and is_enabled)
  then raise exception 'write denied' using errcode='42501'; end if;
  select id into strict actor from public.workspace_members where workspace_id=ws and user_id=auth.uid() and status='active';
  select * into receipt from public.board_operations where actor_id=actor and operation_id=op;
  if found then
    if receipt.fingerprint<>digest then raise exception 'operation reused' using errcode='22023'; end if;
    return receipt.entity_id;
  end if;
  if action_name in ('board.create','board.rename','column.create','column.edit','column.move','column.delete')
    and not public.has_workspace_role(ws,array['owner','admin']) then
    raise exception 'manager required' using errcode='42501';
  end if;
  if action_name='board.create' then
    if target is distinct from b then raise exception 'invalid board' using errcode='22023'; end if;
    insert into public.boards(workspace_id,id,name) values(ws,b,title);
    insert into public.board_columns(workspace_id,board_id,name,is_completed,position)
      select ws,b,case when payload->>'locale'='id' then (array['Belum mulai','Dikerjakan','Selesai'])[i]
        else (array['To Do','In Progress','Done'])[i] end,i=3,public.phase04_rank(div(power(62::numeric,32)*i,4))
      from generate_series(1,3) as i;
  else
    update public.boards set version=version+1,updated_at=now()
      where workspace_id=ws and id=b and version=(cmd->>'baseVersion')::int;
    if not found then raise exception 'refresh board' using errcode='40001'; end if;
    case action_name
      when 'board.rename' then
        update public.boards set name=title where workspace_id=ws and id=b and id=target;
        if not found then raise exception 'invalid board' using errcode='22023'; end if;
      when 'column.create' then
        insert into public.board_columns(workspace_id,board_id,id,name,is_completed,position)
          values(ws,b,target,title,(payload->>'completed')::boolean,public.phase04_gap(ws,b,null,target,anchor));
      when 'column.edit','column.move','column.delete' then
        perform 1 from public.board_columns where workspace_id=ws and board_id=b and id=target;
        if not found then raise exception 'invalid column' using errcode='22023'; end if;
        if action_name='column.delete' then
          if (select count(*) from public.board_columns where workspace_id=ws and board_id=b)<=1
             or exists(select from public.tasks where workspace_id=ws and column_id=target and deleted_at is null)
          then raise exception 'column in use' using errcode='23503'; end if;
          update public.tasks set column_id=(select id from public.board_columns where workspace_id=ws
            and board_id=b and id<>target order by position,id limit 1) where workspace_id=ws and column_id=target and deleted_at is not null;
          delete from public.board_columns where workspace_id=ws and id=target;
        elsif action_name='column.move' then
          new_rank:=public.phase04_gap(ws,b,null,target,anchor);
          update public.board_columns set position=new_rank,updated_at=now(),version=version+1 where workspace_id=ws and id=target;
        else
          update public.board_columns set name=title,is_completed=(payload->>'completed')::boolean,
            updated_at=now(),version=version+1 where workspace_id=ws and id=target;
        end if;
      when 'label.create' then
        insert into public.labels(workspace_id,id,name) values(ws,target,title);
      when 'task.create','task.edit','task.move','task.archive','task.restore','task.delete' then
        if action_name<>'task.create' then
          select * into current_task from public.tasks where workspace_id=ws and board_id=b and id=target
            and deleted_at is null and version=(payload->>'version')::int for update;
          if not found then raise exception 'refresh task' using errcode='40001'; end if;
        end if;
        if action_name in ('task.create','task.move') then
          perform 1 from public.board_columns where workspace_id=ws and board_id=b and id=col;
          if not found then raise exception 'invalid column' using errcode='22023'; end if;
          new_rank:=public.phase04_gap(ws,b,col,target,anchor);
        end if;
        if action_name='task.create' then
          insert into public.tasks(workspace_id,board_id,column_id,id,title,position,created_by,updated_by)
            values(ws,b,col,target,title,new_rank,actor,actor);
        else
          update public.tasks set updated_by=actor,updated_at=now(),version=version+1,
            position=coalesce(new_rank,position),column_id=case when action_name='task.move' then col else column_id end,
            archived_at=case action_name when 'task.archive' then now() when 'task.restore' then null else archived_at end,
            deleted_at=case when action_name='task.delete' then now() end
            where workspace_id=ws and id=target;
        end if;
        if action_name in ('task.create','task.edit','task.delete') then
          delete from public.task_assignees where workspace_id=ws and task_id=target;
          delete from public.task_labels where workspace_id=ws and task_id=target;
        end if;
        if action_name in ('task.create','task.edit') then
          update public.tasks set title=btrim(payload->>'name'),description=coalesce(payload->>'description',''),
            priority=(payload->>'priority')::smallint,start_date=nullif(payload->>'start','')::date,
            due_date=nullif(payload->>'due','')::date
            where workspace_id=ws and id=target;
          for item in select value::uuid from jsonb_array_elements_text(payload->'members') loop
            perform 1 from public.workspace_members m join public.profiles p on p.id=m.user_id
              where m.id=item and m.workspace_id=ws and m.status='active' and p.status='active' and p.deleted_at is null;
            if not found then raise exception 'invalid assignee' using errcode='22023'; end if;
            insert into public.task_assignees values(ws,target,item);
          end loop;
          insert into public.task_labels select ws,target,value::uuid from jsonb_array_elements_text(payload->'labels');
        end if;
      else raise exception 'invalid command' using errcode='22023';
    end case;
  end if;
  insert into public.board_operations(workspace_id,board_id,actor_id,operation_id,entity_id,action,fingerprint)
    values(ws,b,actor,op,target,action_name,digest);
  return target;
end $$;
revoke all on function public.board_write(jsonb) from public,anon;
grant execute on function public.board_write(jsonb) to authenticated;

-- Single snapshot prevents mixed versions and PostgREST row limits on a board.
create function public.board_snapshot(ws uuid,b uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'board',to_jsonb(x),
    'columns',coalesce((select jsonb_agg(c order by c.position,c.id) from public.board_columns c
      where c.workspace_id=ws and c.board_id=b),'[]'),
    'labels',coalesce((select jsonb_agg(l order by l.name,l.id) from public.labels l where l.workspace_id=ws),'[]'),
    'tasks',coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object(
      'members',array(select member_id from public.task_assignees where workspace_id=ws and task_id=t.id),
      'labels',array(select label_id from public.task_labels where workspace_id=ws and task_id=t.id))
      order by t.position,t.id) from public.tasks t where t.workspace_id=ws and t.board_id=b),'[]')
  ) from public.boards x where x.workspace_id=ws and x.id=b;
$$;
revoke all on function public.board_snapshot(uuid,uuid) from public,anon;
grant execute on function public.board_snapshot(uuid,uuid) to authenticated;
create function public.my_board_tasks() returns jsonb
language sql stable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'workspace',w.name,'workspaceId',w.id,
    'board',b.name,'boardId',b.id,'due',t.due_date,'priority',t.priority,'status',c.name)
    order by t.due_date nulls last,t.priority desc,t.id),'[]')
  from public.workspace_members m
  join public.task_assignees a on (a.workspace_id,a.member_id)=(m.workspace_id,m.id)
  join public.tasks t on (t.workspace_id,t.id)=(a.workspace_id,a.task_id)
  join public.board_columns c on (c.workspace_id,c.id)=(t.workspace_id,t.column_id)
  join public.boards b on (b.workspace_id,b.id)=(t.workspace_id,t.board_id)
  join public.workspaces w on w.id=t.workspace_id
  where m.user_id=auth.uid() and m.status='active' and t.archived_at is null and not c.is_completed and w.archived_at is null;
$$;
revoke all on function public.my_board_tasks() from public,anon;
grant execute on function public.my_board_tasks() to authenticated;
commit;
