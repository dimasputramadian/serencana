# Phase 03A — workspace database and security

The original eight accounts and four workspaces were cleaned up manually before Phase 03D, as confirmed by the project owner. See the Phase 03 freeze for subsequent test runs.

## Scope and decisions

- Adds four workspace tables, composite tenant references, active owner constraints, membership RLS, and trusted RPCs for create, invitation issue/accept/revoke, role change, ownership transfer, and membership removal.
- Invitation links use two random UUIDv4 values (244 random bits), returned once. Only SHA-256 hashes are stored. Tokens expire within 30 days, can have bounded use counts, and can be revoked. Short room codes are not issued in 03A because server-side rate limiting is required before they are safe.
- The initial owner is the creator. Only an owner can change roles or transfer ownership; owner and admin can issue/revoke invitations and remove ordinary members. A member or viewer can leave. Invitation roles are limited to member/viewer. Viewers have read access but no table write grants. All new modules remain disabled until their release phase.
- Membership removals preserve rows. Phase 08/09 must add financial lifecycle guards before financial records exist. Workspace archive/delete and module configuration RPCs are deferred to Phase 03B or a later approved slice; the 03A database grants no direct mutation path for them.
- `workspace_invites.created_by` and `workspace_members.invited_by` refer to **member row IDs** through composite foreign keys, rather than profile IDs in the Phase 00 dictionary. This is necessary to reject cross-tenant references at the database level.

## Manual migration order (Supabase SQL Editor)

The project owner confirmed manual application to dedicated development in this order. No migrations were rerun during verification.

1. `supabase/migrations/20261219000100_phase03a_workspace_schema.sql`
2. `supabase/migrations/20261219000200_phase03a_workspace_security.sql`

For recovery, inspect schema state and use a forward correction to preserve data.

## Integration tests and external checks

Dedicated development Supabase passed 4/4 tests in 14.91s with `npx vitest run --config vitest.integration.config.ts tests/integration/phase03a-workspace.test.ts`. Both `npm run lint` and `npm run typecheck` passed. The two connected runs left eight synthetic Auth accounts and four workspaces. Each run retains its fixtures because membership history restricts deletion.

The suite verified anonymous denial, nonmember and removed-user isolation, cross-tenant foreign keys, all four roles, ownership transfer and rejection of sole-owner demotion. A direct service insert returned permission error 42501 before checking ownership, so the test now requires constraint error 23514 on demotion. Transfer makes the former owner an admin. The test verifies removal is denied until the new owner demotes that admin to member. Invitation checks cover hash visibility, privileged role rejection, single-use replay, expired redemption and revocation.

Browser invite flows, role behavior after session refresh and external email and OAuth checks remain unverified in this run.

## Acceptance checklist

- [x] Four tables, tenant FKs, indexes, and RLS defined in versioned migrations.
- [x] Workspace creation and ownership transfer implemented as transactions.
- [x] Link token hashing, expiry, usage limit, and revocation implemented.
- [x] Role escalation and direct writes blocked by grants and RPC checks.
- [x] Real PostgreSQL integration suite passes after manual migration application.
- [ ] Real browser and provider checks pass.
- [ ] Finance lifecycle guards added before Phase 08/09 financial data.
