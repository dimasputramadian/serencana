-- Trusted service operations need explicit table privileges as well as RLS bypass.
-- In particular, the Phase 02 synthetic-account test deletes its own profiles
-- before deleting auth.users rows because profiles uses ON DELETE RESTRICT.
grant select, delete on table public.profiles to service_role;
