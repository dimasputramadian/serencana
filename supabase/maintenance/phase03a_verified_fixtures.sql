-- Development SQL Editor only, separate from migrations. Both confirmed runs or rollback.
begin;
do $$
declare
  ids uuid[];
  spaces uuid[];
  affected integer;
begin
  lock table public.workspaces,public.workspace_members,public.workspace_invites,
    public.workspace_modules in share row exclusive mode;
  select array_agg(p.id) into ids from public.profiles p join auth.users u on u.id=p.id
  where p.email=u.email and p.app_role='user' and p.full_name='' and p.onboarding_completed_at is null
    and p.avatar_path is null and p.email ~ '^serencana-phase03a-[a-f0-9-]{36}-[0-3]@example[.]com$'
    and (p.email,p.created_at) in (
      select email,created_at from public.profiles where
      (email like 'serencana-phase03a-780a7%' and created_at in
        ('2026-12-18 18:50:46.871972+00','2026-12-18 18:50:48.334174+00','2026-12-18 18:50:49.211783+00','2026-12-18 18:50:49.898196+00'))
      or (email like 'serencana-phase03a-1ee80%' and created_at in
        ('2026-12-18 18:51:23.329494+00','2026-12-18 18:51:24.093233+00','2026-12-18 18:51:24.768276+00','2026-12-18 18:51:25.462816+00'))
    );
  select array_agg(id) into spaces from public.workspaces
    where owner_id=any(ids) and ((name='Alpha' and version=2) or (name='Beta' and version=1));
  if cardinality(ids) is distinct from 8 or cardinality(spaces) is distinct from 4
    or (select count(*) from public.workspace_members where workspace_id=any(spaces) or user_id=any(ids)) <> 8
    or exists (select from public.workspace_members where (workspace_id=any(spaces)) <> (user_id=any(ids)))
    or (select count(*) from public.workspace_invites where workspace_id=any(spaces)) <> 8
    or exists (select from storage.objects where owner_id=any(ids::text[])) then
    raise exception 'Fixture set changed. Stop and review.';
  end if;
  delete from public.workspace_invites where workspace_id=any(spaces);
  delete from public.workspace_modules where workspace_id=any(spaces);
  update public.workspace_members set invited_by=null where workspace_id=any(spaces);
  delete from public.workspace_members where workspace_id=any(spaces);
  delete from public.workspaces where id=any(spaces);
  delete from public.profiles where id=any(ids);
  delete from auth.users where id=any(ids);
  get diagnostics affected = row_count;
  if affected <> 8 then raise exception 'Unexpected account count'; end if;
end $$;
commit;
