# Phase 04 — Kanban core

Local implementation on `feature/phase-04-kanban` from `v0.3.0` (7893635). No hosted Phase 04 migrations, deployment or Phase 05 work.

## Apply in Supabase SQL Editor

On the development project with Phase 03 already installed, run each full file once in order.

1. `supabase/migrations/20261219000400_phase04_boards.sql` creates the six domain tables, private operation receipts, indexes, composite keys, read policies and Board module controls.
2. `supabase/migrations/20261219000500_phase04_board_commands.sql` installs ordering helpers, transactional writes, the board snapshot and My Tasks queries.

Each file has its own transaction. Stop on error, roll back any open failed transaction and inspect the committed state. If file 1 succeeded, correct file 2 without rerunning file 1. Preserve existing data and use forward migrations after release. No environment changes are needed. Install locked dependencies with `npm ci`.

The earlier development cleanup is separate. The Phase 03 release check found 10 synthetic profiles, 5 workspaces and 9 invitations. Use only the guarded `supabase/maintenance/phase03d_verified_fixtures.sql` in development for that set. Do not rerun Phase 03 migrations.

## Behavior and decisions

- `src/features/boards/` implements localized boards, editable ordered columns, explicit completion, task detail links, archive, restoration, soft deletion, assignment, labels, priorities, dates, filters and sorting. `src/features/workspaces/` and the personal layout expose Boards and `/my-tasks`. My Tasks lists the signed-in member's active, incomplete assignments by deadline across active workspaces.
- Templates enable Board through the existing module preference. Older workspaces with no explicit plan default to Board except Custom. Disabling hides navigation and preserves read access to historical links. Archived workspaces and viewers are read-only. Owners and admins manage boards and columns. Active non-viewers can manage tasks and create workspace labels.
- Direct client writes are revoked. The RPC locks the workspace, checks membership and board version, verifies task versions and applies relationship changes atomically. Membership IDs must be active in the same workspace. Only empty columns can be removed and one must remain. Archived cards count as contents.
- Base-62 fractions use 32 digits, C collation and ID tie-breaking. Exhaustion redistributes the affected list in the transaction. The client previews moves and offers a keyboard-accessible move form. Filtering, sorting or viewing archives disables drag ordering.
- Commands carry account, workspace, entity and operation IDs plus a base version. Identical retries reuse receipts. A changed request cannot reuse the same receipt. Concurrent edits to different tasks can cause conservative board conflicts. Reload after preserving local changes. Writes require connectivity. Durable offline replay and realtime remain Phase 06.
- Package manifests add dnd-kit and development-only PGlite. CI includes the embedded PostgreSQL suite. Tests live in `tests/unit/phase04-*`, `tests/integration/phase04-board.test.ts`, `tests/e2e/phase04-drag.spec.ts` and `tests/e2e/fixtures/lanes.tsx`.

## Verification

- Lint, typecheck and production build passed.
- `npm test` passed 28/28 in 11 files after correcting the dialog test to expose its open state.
- `npm run test:e2e -- --workers=2 --timeout=90000 --trace=off` with PHASE02_LIVE_E2E=1 passed 27 Chromium checks and skipped the linked-fixture Phase 03 scenario. The isolated board component used production CSS at widths 320, 390, 768, 1024 and 1440. Keyboard navigation was corrected to target empty columns. Mouse and emulated touch also produced the expected move commands.
- `npm run test:integration:phase04` passed 6/6 in ephemeral PostgreSQL with local Auth functions. It covers tenant and board boundaries, viewer and anonymous access, relationship validation, deterministic ordering, rollback, receipt replay, stale commands, archive, tombstones, membership removal, module controls and rank redistribution. Competing intents share a single database connection.
- `npm run test:integration:phase02` passed 5/5 against development Supabase with fixture teardown.

## Remaining acceptance checks

After manual application, verify a manager, member, viewer and outsider in separate sessions. Create two boards, move and reload columns and tasks, verify My Tasks, reject a foreign assignee, race two clients, check archived and disabled states, and revoke access with a board open. Check both languages on physical touch devices. Hosted end-to-end Kanban and independent-session contention remain unverified. The Phase 03 suites that retain workspace fixtures were not repeated. Their previous evidence is in the Phase 03 freeze.
