# ADR-003: Authentication and Authorization

**Status:** Accepted

## Context
Serencana requires email/password and Google OAuth authentication, application-level roles (`user`, `admin`, `super_admin`), and workspace-level roles (`owner`, `admin`, `member`, `viewer`), plus actor-specific financial permissions.

## Decision
Use **Supabase Auth** with `@supabase/ssr` HTTP-only cookies. Enforce application roles and workspace roles at the database/RPC layer. Platform admins do **not** receive implicit access to private workspace content.

## Alternatives Considered
1. Custom JWT/session implementation.
2. Granting `super_admin` global RLS bypass.

## Rationale
Supabase Auth integrates natively with `auth.uid()` in RLS. Denying platform admins implicit private access protects user privacy and prevents administrative abuse.

## Consequences
- Invite acceptance, role changes, and ownership transfer must run in trusted RPCs.
- `profiles.app_role` cannot be updated by clients.

## Risks
- Open redirect in OAuth callback or stale session tokens after role revocation.

## Validation Requirements
- E2E tests for OAuth callback validation, invite continuation, role escalation rejection, and viewer write denial.
