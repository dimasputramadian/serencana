begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('workspace-files','workspace-files',false,3145728,array['image/jpeg','image/png','application/pdf']);
create policy task_file_upload on storage.objects for insert to authenticated with check(
 bucket_id='workspace-files' and owner_id=auth.uid()::text and name ~ '^[0-9a-f-]{36}/task/[0-9a-f-]{36}/[0-9a-f-]{36}-[A-Za-z0-9_-]+[.](jpg|png|pdf)$'
 and exists(select from public.tasks t join public.workspaces w on w.id=t.workspace_id
   join public.workspace_modules m on m.workspace_id=w.id and m.module_key='board' and m.is_enabled
   where t.workspace_id::text=split_part(storage.objects.name,'/',1) and t.id::text=split_part(storage.objects.name,'/',3)
     and w.archived_at is null and public.has_workspace_role(t.workspace_id,array['owner','admin','member'])));
create policy task_file_read on storage.objects for select to authenticated using(
 bucket_id='workspace-files' and exists(select from public.attachments a join public.tasks t
 on t.workspace_id=a.workspace_id and t.id=a.task_id where a.path=storage.objects.name and public.is_workspace_member(a.workspace_id)));
commit;
