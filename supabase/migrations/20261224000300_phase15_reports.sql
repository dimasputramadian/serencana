begin;

create function public.advanced_financial_report(ws uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', w.name,
    'expenses', coalesce((
      select jsonb_agg(jsonb_build_object('title',e.title,'category',e.category,
        'spent_on',e.spent_on,'amount_idr',e.amount_idr) order by e.spent_on,e.id)
      from public.expenses e where e.workspace_id = ws and not e.voided
    ), '[]'::jsonb),
    'settlements', coalesce((
      select jsonb_agg(jsonb_build_object('status',s.status,'amount_idr',s.amount_idr,'updated_at',s.updated_at at time zone 'UTC'))
      from public.settlements s where s.workspace_id = ws and s.status in ('submitted','confirmed')
    ), '[]'::jsonb),
    'productivity', coalesce((
      select jsonb_agg(jsonb_build_object('id',b.id,'module_key',b.module_key,'category',b.category,
        'title',b.title,'amount_idr',b.amount_idr) order by b.category,b.id)
      from public.productivity_entries b where b.workspace_id = ws
        and b.module_key = 'budget' and b.deleted_at is null and public.productivity_visible(ws,'budget')
    ), '[]'::jsonb)
  )
  from public.workspaces w where w.id = ws and w.deleted_at is null and public.finance_visible(ws)
    and public.advanced_feature_enabled(ws,'reports');
$$;
revoke all on function public.advanced_financial_report(uuid) from public, anon;
grant execute on function public.advanced_financial_report(uuid) to authenticated;

commit;
