# Development baseline through Phase 07

Phase 04 added Kanban, Phase 05 added collaboration, Phase 06 added workspace sync, and Phase 07 added the logistics checklist. See the phase reports for earlier decisions. No stable release or deployment. Hosted SQL has not been applied by the agent.

## Supabase SQL Editor

Starting with Phase 03 already installed, execute each complete file exactly once in this order. Stop on any error. Confirm the migration history before starting and do not replay earlier files.

1. `supabase/migrations/20261219000400_phase04_boards.sql`
2. `supabase/migrations/20261219000500_phase04_board_commands.sql`
3. `supabase/migrations/20261219000600_phase05_collaboration.sql`
4. `supabase/migrations/20261219000700_phase05_private_files.sql`
5. `supabase/migrations/20261221000100_phase06_realtime.sql`
6. `supabase/migrations/20261221000200_phase07_logistics.sql`

Review private Realtime settings in PHASE_06_REPORT.md. Enable Logistics in workspace settings. Download the workspace on a trusted device to edit offline. Supported browsers need IndexedDB and Web Locks. Foreground sync resumes on reconnect. Offline membership is based on the last verified snapshot until the next server check.

## Logistics

The workspace route `/w/[workspaceId]/logistics` uses the same checklist for live and downloaded data. Owner, admin and member can write. Viewers can read. Item version guards, operation receipts, active PIC and task checks, composite keys and RLS protect changes. Activity signals trigger refresh. Category is reusable free text. Each optional estimate is a total in whole IDR. A ready item has no payment effect. Future expenses can reference the composite workspace and item key. Actual spend and conversion are deferred to Phase 08.

## Local verification

- Lint, typecheck and production build passed. Unit suite passed 31 tests. Embedded PostgreSQL passed 9 cases, including logistics links, roles, replay and version conflicts. Dedicated development Phase 02 regression passed 5 cases.
- Chromium passed 28 tests with Phase 02 live checks enabled. The live Phase 03 workspace scenario was skipped to avoid retained remote fixtures. The offline mobile check uses a browser-only synthetic workspace. Google provider redirect and generated confirmation/recovery links do not prove end-to-end OAuth or inbox delivery.
- Hosted Phase 04–07, multi-client collaboration, storage policies on real files and manual UAT remain pending.

## Consolidated acceptance plan

- Run lint, typecheck, build, unit, embedded PostgreSQL and Chromium suites. PGlite substitutes auth, storage and Realtime schemas. Browser fixture data is local.
- After manual SQL, use isolated development accounts for Phase 02–03 regression, OAuth, email verification, reset, invitations, revocation, role changes and transfer. Track generated IDs and verify cleanup.
- Check all four roles across two tenants. Test disabled modules, archived workspaces, forged links, direct writes, task moves and ordering, comments, private file access, signed URL expiry and recipient-only inbox.
- Verify two live devices and two tabs. Check presence, reconnect catch-up, permission changes, storage eviction, cold offline reload, logout/account switches, duplicate sends after lost responses, conflicts and retry.
- Complete Indonesian and English UAT on phone and desktop, including keyboard and touch, accessibility, logistics readiness, estimates and linked tasks. Record evidence and resolve failures before any stable tag.
