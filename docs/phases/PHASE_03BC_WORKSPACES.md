# Phase 03B and 03C — workspace management

The personal dashboard lists active and archived workspaces and supports creation and joining. Open a workspace for its overview, members and settings. The switcher and navigation adapt to screen size. Sidebar collapse is saved per account on the device. The screens use Indonesian and English and require connectivity for changes.

## Development SQL Editor

Phase 03A is already applied. Run each script separately.

1. For the two verified development test runs only, run `supabase/maintenance/phase03a_verified_fixtures.sql` once. It checks the synthetic emails, exact creation timestamps, membership boundaries and expected counts before removing eight accounts and four workspaces in one transaction. Stop on mismatch. Keep this script out of migrations.
2. Apply only `supabase/migrations/20261219000300_phase03bc_workspace_lifecycle.sql`. It adds module preferences, a member directory with display names, lifecycle operations and additional membership guards. A failure rolls back the transaction. Correct applied changes with a forward migration.

The project owner confirmed manual execution of both scripts before Phase 03D. Do not rerun them. No new environment variables or packages are required.

## Decisions and Phase 03D checks

- Template choices save planned modules separately from released features. No optional module is available yet. Invitations use links only. Short codes need server rate limiting.
- Owners archive before soft deletion. Archiving revokes active invites. Deletion checks the workspace version, typed name and a password or OAuth authentication within five minutes. Verify both providers' authentication method claims in development. Extend lifecycle guards before financial data exists.
- Check concurrent edits, archive and restore, all four roles, ownership transfer, leaving and rejoining with a fresh link, invite continuation through login and registration, deleted workspace isolation and access after removal.
- Verify Indonesian and English, keyboard navigation, mobile layouts, loading, offline and error states. Integration, security regression, E2E and UAT remain pending for Phase 03D.
