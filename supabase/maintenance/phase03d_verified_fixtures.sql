-- Development only. Exact December 19 integration and Playwright runs.
begin;
do $$
declare
  ids uuid[];
  spaces uuid[];
  affected integer;
begin
  lock table public.workspaces,public.workspace_members,public.workspace_invites,
    public.workspace_modules in share row exclusive mode;
  with runs(prefix, last_index) as (values
    ('serencana-phase03a-6ba3cd55-3492-459f-8386-c3dc8697f5bf-',3),
    ('serencana-phase03d-26018f86-1fbb-4625-a820-cbdad63a1374-',1),
    ('serencana-phase03d-64f08ea2-0945-4543-a5c4-df9eec1f08b7-',1),
    ('serencana-phase03d-a2e77c00-444d-4866-8d2d-a407e3c68bd9-',1)
  )
  select array_agg(p.id) into ids from runs r
    cross join lateral generate_series(0,r.last_index) as n(i)
    join public.profiles p on p.email=r.prefix||n.i||'@example.com'
    join auth.users u on u.id=p.id and u.email=p.email
    where p.created_at between '2026-12-19 04:29:31+00' and '2026-12-19 04:36:26+00'
      and p.app_role='user' and p.avatar_path is null and p.onboarding_completed_at is null;
  select array_agg(id) into spaces from public.workspaces where owner_id=any(ids)
    and (id,version) in (
      ('bb8a8403-bb72-4561-99ef-79c329794c45',1),
      ('c5d10887-d31a-432e-965b-842f9b302132',7),
      ('4a53ea42-e1bb-4aa8-9980-ea9725e2e32c',4),
      ('5f6fb0f9-47ee-4a48-8f67-759dbe7beb8b',6),
      ('7b39b3cb-ebe5-49a0-94e0-5e6dddc18aea',6)
    );
  if cardinality(ids) is distinct from 10 or cardinality(spaces) is distinct from 5
    or exists (select from public.workspace_members where (workspace_id=any(spaces)) <> (user_id=any(ids)))
    or (select count(*) from public.workspace_members where workspace_id=any(spaces)) <> 10
    or (select count(*) from public.workspace_invites where workspace_id=any(spaces)) <> 9
    or exists (select from storage.objects where owner_id=any(ids::text[])) then
    raise exception 'Fixture mismatch. Stop and review.';
  end if;
  delete from public.workspace_invites where workspace_id=any(spaces);
  delete from public.workspace_modules where workspace_id=any(spaces);
  update public.workspace_members set invited_by=null where workspace_id=any(spaces);
  delete from public.workspace_members where workspace_id=any(spaces);
  delete from public.workspaces where id=any(spaces);
  delete from public.profiles where id=any(ids);
  delete from auth.users where id=any(ids);
  get diagnostics affected = row_count;
  if affected <> 10 then raise exception 'Unexpected Auth count'; end if;
end $$;
commit;
