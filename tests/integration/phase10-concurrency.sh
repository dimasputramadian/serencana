#!/usr/bin/env bash
# An isolated Unix socket with peer authentication, no TCP and no hosted credentials.
set -euo pipefail
export PATH="$(pg_config --bindir):$PATH"
root=$(mktemp -d)
export PGHOST="$root" PGDATABASE=postgres PGUSER="$(id -un)" PGPORT=5487
initdb -D "$root/pg" --auth-local=peer --auth-host=reject --no-locale --encoding=UTF8 >/dev/null
pg_ctl -D "$root/pg" -l "$root/log" -o "-k $root -p 5487 -c listen_addresses='' -c wal_level=logical" -w start
trap 'pg_ctl -D "$root/pg" -m fast -w stop' EXIT
psql_local() { psql -X -q -v ON_ERROR_STOP=1 "$@" 2> >(sed -u -E 's/^((psql:.*:)?(ERROR|FATAL|CONTEXT|DETAIL):)/::error::\1/' >&2); }
psql_local <<'SQL'
create role anon;create role authenticated;create role service_role bypassrls;
create schema auth;create schema storage;create schema realtime;
create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.actor',true)::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
create table storage.objects(bucket_id text,name text,owner_id text);
alter table storage.objects enable row level security;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
grant usage on schema storage,auth to authenticated;
grant insert,select on storage.objects to authenticated;
create table realtime.messages(extension text);
create function realtime.topic() returns text language sql as $$select null::text$$;
create publication supabase_realtime;
SQL
for migration in supabase/migrations/*.sql; do psql_local -f "$migration"; done
psql_local <<'SQL'
insert into auth.users select md5(i::text)::uuid,'fixture'||i::text||'@example.com','{}'::jsonb from generate_series(1,4) i;
select set_config('test.actor',md5('1'),false);
select public.save_workspace(null,1,'create','Race','','custom','home','{finance}') as ws \gset
insert into workspace_members(workspace_id,user_id,role) select :'ws',md5(i::text)::uuid,'member' from generate_series(2,4) i;
create function public.race_command(w uuid,act text,entity text,version int,amount int) returns jsonb language sql as $$
select jsonb_build_object('workspaceId',w,'accountId',auth.uid(),'action',act,'entityId',md5(entity)::uuid,'baseVersion',version,'operationId',gen_random_uuid(),
 'payload',jsonb_build_object('recipient_id',(select id from workspace_members where user_id=md5('1')::uuid),
 'payer_id',(select id from workspace_members where user_id=md5(entity)::uuid),
 'title','Test','category','test','spent_on','2026-12-21','amount_idr',amount,'mode','equal',
 'shares',(select jsonb_agg(jsonb_build_object('member_id',id,'input',1)) from workspace_members where user_id in (md5('2')::uuid,md5('3')::uuid))))
$$;
select record_expense_with_splits(race_command(:'ws','expense.create','1',0,100));
select record_expense_with_splits(race_command(:'ws','expense.create','4',0,20));
set role authenticated;
select set_config('test.actor',md5('2'),false);
select settlement_write(race_command(:'ws','settlement.propose','s2',2,60));
select set_config('test.actor',md5('3'),false);
select settlement_write(race_command(:'ws','settlement.propose','s3',3,60));
SQL
ws=$(psql_local -Atc 'select id from workspaces')
dir=$(mktemp -d)
race(){
 local who=$1 verb=$2 entity=$3 version=$4
 psql_local -v VERBOSITY=verbose <<SQL
begin;
set local role authenticated;
select set_config('test.actor',md5('$who'),true);
select settlement_write(race_command('$ws','settlement.$verb','$entity',$version,60));
select pg_sleep(0.4);
commit;
SQL
}
race 2 submit s2 1 >"$dir/a" 2>&1 & first=$!
race 3 submit s3 1 >"$dir/b" 2>&1 & second=$!
a=0;b=0;wait "$first" || a=$?; wait "$second" || b=$?
test $((a+b)) -eq 3 && grep -q 23514 "$dir/a" "$dir/b" || { cat "$dir/a" "$dir/b"; exit 1; }
winner=$(psql_local -Atc "select case when id=md5('s2')::uuid then 's2' else 's3' end from settlements where status='submitted'")
race 1 confirm "$winner" 2 >"$dir/c" 2>&1 & first=$!
race 1 confirm "$winner" 2 >"$dir/d" 2>&1 & second=$!
a=0;b=0;wait "$first" || a=$?; wait "$second" || b=$?
test $((a+b)) -eq 3 && grep -q 42501 "$dir/c" "$dir/d" || { cat "$dir/c" "$dir/d"; exit 1; }
test "$(psql_local -Atc "select count(*) from finance_audit where action='settlement.confirm'")" = 1
test "$(psql_local -Atc "select sum(net) from ledger('$ws')")" = 0
echo 'Competing reservations and concurrent confirmations passed.'
