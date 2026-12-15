# Phase 02 RLS and grants

`profiles`: authenticated `SELECT` and `UPDATE` only when `auth.uid()=id`; updates require active status. `authenticated` receives UPDATE grants only for `full_name`, `avatar_path`, `onboarding_completed_at`. Role, status, email, ID and timestamps are not client writable. `user_preferences`: owner-only SELECT/UPDATE; grants cover only locale, theme, timezone, sidebar and onboarding step. No anonymous grants or policies. Storage policies allow users to read, insert and delete only objects in their own avatar path. The bucket is private. Platform admins receive no implicit read bypass.

RLS and grants require tests using two real authenticated identities and an anonymous client in an isolated Supabase project. No such test has run yet. SQL review is not evidence of live authorization enforcement.
