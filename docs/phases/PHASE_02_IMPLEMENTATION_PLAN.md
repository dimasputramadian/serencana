# Serencana — Phase 02 Implementation Plan (Authentication & Profile)

Version 1.0 · Proposed at End of Phase 01 (Not Started — Awaiting Approval)

## 1. Objective
Implement secure user authentication, profile creation, user preferences, and account-scoped local storage lifecycle on top of the Phase 01 foundation.

## 2. Scope (Phase 02 Only)
1. **Database Migration (Phase 02):**
   - `profiles` and `user_preferences` tables with RLS enabled (`auth.uid() = id`).
   - Protect `profiles.app_role` from client-side updates (trigger or column-level restriction).
   - Idempotent profile/preferences initialization trigger on `auth.users` insert.
2. **Authentication Flows:**
   - `/login`, `/register`, password reset, email verification handling.
   - Google OAuth and `/auth/callback` with strict relative-path redirect allowlist (prevent open redirects).
   - Invitation token continuation across login/register (`next=/join/[token]`) without revealing private workspace details.
3. **Protected Routes & Proxy:**
   - Wire `src/proxy.ts` using the current Next.js 16 and Supabase SSR pattern; validate identity with `getClaims()`/`getUser()` as appropriate and protect `(personal)` routes (`/dashboard`, `/settings`, etc.).
4. **Profile, Preferences & Account Lifecycle:**
   - `/settings` for name, avatar upload (private/validated), locale (`id`/`en`), and theme (`light`/`dark`/`system`).
   - Account-scoped IndexedDB lifecycle on logout/account switch: lock old-account access, inspect every unacknowledged outbox status, offer online sync, same-account recovery, or explicit export/discard. Call `purgeAccountLocalDb(accountId)` only after acknowledgement or explicit discard. On membership revocation, purge inaccessible snapshots and preserve rejected local drafts only behind the same-account recovery flow.
   - Account export/deletion guards (blocking deletion if sole workspace owner or unresolved financial obligations exist).

## 3. Dependencies to Add in Phase 02
- `react-hook-form`, `@hookform/resolvers` (for auth & profile forms).

## 4. Phase 02 Acceptance Criteria
- [ ] Email register/login/logout/reset and Google OAuth callback work against a test Supabase project (or documented as blocked if external OAuth credentials are absent).
- [ ] Open redirect attempts in `/auth/callback` are rejected.
- [ ] Direct client attempts to elevate `profiles.app_role` are denied by PostgreSQL.
- [ ] Logout/account switch blocks cross-account reads, preserves unsent operations until acknowledgement or explicit discard, and purges the database cleanly when selected.
- [ ] All lint, typecheck, unit, integration, and E2E checks pass.
