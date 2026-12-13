# Serencana — Product Requirements Document

> **Banyak kepala. Satu rencana.**

| Metadata | Value |
|---|---|
| Product | Serencana |
| Version | 1.0 — planning baseline |
| Date | 13 December 2026 |
| Category | Collaborative groupware and shared expense management |
| Platform | Responsive web application / installable PWA |
| Architecture | Modular, multi-tenant, offline-capable, realtime |
| Initial market | Indonesia; students, campus organizations, small groups and outdoor communities |
| Status | Approved product direction; engineering specification subject to validation |
| Companion documents | `DESIGN_SYSTEM.md`, `DEVELOPMENT_ROADMAP.md`, `AGENTS.md` |

## 1. Product vision

Serencana is one shared workspace where a group plans activities, assigns responsibilities, prepares logistics, tracks spending and settles shared obligations. Members can continue essential work without connectivity and synchronize when connectivity returns. The primary differentiator is the connection between operational work and shared finances, not the number of modules.

**Positioning:** Plan together. Work together. Split together.

**Product promise:** Rencanakan kegiatan, bagi tanggung jawab, dan kelola pengeluaran bersama dalam satu ruang.

### 1.1 Goals and non-goals

- Provide a low-friction invitation and onboarding experience.
- Make ownership, task status, deadlines and shared spending transparent to authorized members.
- Connect tasks and logistics to actual expenses without duplicate entry or double counting.
- Calculate correct, reproducible member balances and support externally paid settlements.
- Support local editing of essential data after a workspace has been downloaded; preserve unsent changes through reload and reconnect.
- Enforce tenant isolation, authorization, privacy and accessible interaction from the first release.
- Avoid becoming a full ERP, wallet, payment processor, social network or feature-for-feature clone of Trello/Notion/Splitwise.

### 1.2 Problem statement

Small groups often use messaging apps, spreadsheets, task boards and personal notes independently. Responsibilities and payment records are fragmented; changes are difficult to follow; shared costs are calculated manually; and internet access is not always reliable. Serencana joins these workflows in one workspace. These are product hypotheses, not validated market research findings.

### 1.3 Success measures

Measure registration-to-first-workspace conversion, invite acceptance, workspaces with two or more active members, task completion, linked-expense usage, settlement completion, D7/D30 retention, sync success and time to first useful action. Collect only necessary events, never transaction contents, financial amounts, receipts or private text in analytics. Set business targets after beta data is available. Technical release gates are defined in section 16.

## 2. Users and use cases

| Segment | Example | Primary job to be done |
|---|---|---|
| Students | Tugas kelompok / lomba | Assign work, share notes and files, split project costs |
| Campus organizations | Makrab / seminar | Coordinate divisions, track logistics and spending |
| Outdoor communities | Hiking / camping | Prepare gear, record spending offline, settle after trip |
| Friends / family | Travel / gatherings | Share schedules, packing lists and expenses |
| Small teams | Freelance / community project | Coordinate tasks and operational expenses |
| Shared households | Kos bersama | Share chores and bills |

Initial acquisition and usability testing should prioritize students and small communities. Do not assume product-market fit before interviews and actual usage.

### 2.1 End-to-end scenario

Dimas creates a hiking workspace, chooses Board, Logistics and Finance, invites four friends through a link, and assigns a tent rental task to Azan. Azan marks the gear ready, records a Rp160.000 expense against the task and splits it among four participating members (Rp40.000 each). The fifth member is excluded. The group sees updated task progress and balances. While offline, a member records another expense and sees it as pending synchronization. On reconnect, the server validates the write and updates other members. A debtor transfers money outside Serencana; the recipient confirms receipt in the app. The workspace is archived when work and finances are complete.

## 3. Release strategy and priorities

P0 = MVP release gate; P1 = post-MVP productivity and operations; P2 = advanced or monetization. These labels express scope, not completion status.

| Release | Scope |
|---|---|
| V0.1 Groupware Core | Identity, workspace, invitations, boards, tasks, collaboration |
| V0.2 Financial Collaboration | Logistics, expenses, split, settlement |
| V1.0 Offline-capable MVP | Realtime, reliable offline flows, PWA, security, UAT |
| V1.1 Productivity | Budget, calendar, shared notes, file browser, push, admin operations |
| V2.x | Advanced collaboration, exports, optional AI and monetization |

Offline data modeling, identity and tenant boundaries start in foundation; do not postpone architectural work until V1.0. Implement only features within the active phase.

## 4. Workspace and information architecture

A personal account belongs to zero or more independent workspaces. Workspace membership establishes the user’s permissions; it is not a global role. A workspace supports one or more boards, optional feature modules, member-specific assignments, and a shared activity history.

| Template | Default modules (when available) |
|---|---|
| General Project / Tugas Kelompok | Board, Calendar, Notes, Files |
| Hiking & Camping | Board, Logistics, Finance, Budget, Calendar, Notes, Files |
| Kepanitiaan | Board, Logistics, Finance, Budget, Calendar, Notes, Files |
| Travel & Holiday | Board, Logistics, Finance, Budget, Calendar, Notes |
| Shared Living | Board, Logistics, Finance, Budget, Calendar |
| Custom | User selection |

Core workspace, members and activity are always available. Modules not implemented yet must not appear as enabled or functional. Disabling a module is non-destructive; historical records and dependencies remain accessible to authorized users. Finance cannot be disabled while there are unresolved balances, submissions or pending financial changes. Budget depends on Finance; board/logistics references are preserved when a module is hidden. Owner controls configuration.

## 5. Identity and permissions

Application roles: `user`, `admin`, `super_admin`. Platform admin access is limited to operational metadata, account moderation, feedback and audited actions. Platform admins do not automatically have access to private tasks, notes, receipts, payment details or workspace contents.

Workspace roles: `owner`, `admin`, `member`, `viewer`. Exactly one active owner per workspace. A person can hold a different workspace role in each workspace.

| Action | Owner | Admin | Member | Viewer |
|---|---|---|---|---|
| Read authorized workspace content | Yes | Yes | Yes | Yes |
| Create/edit shared tasks and logistics | Yes | Yes | Yes | No |
| Comment, assign valid members | Yes | Yes | Yes | No |
| Create expense; edit own eligible expense | Yes | Yes | Yes | No |
| Manage boards/columns | Yes | Yes | No | No |
| Invite/revoke invites | Yes | Yes | No | No |
| Remove ordinary members (subject to financial guards) | Yes | Yes | No | No |
| Change workspace roles | Yes | No | No | No |
| Configure modules / transfer ownership | Yes | No | No | No |
| Archive/delete workspace | Yes | No | No | No |

Finance-specific permissions override generic role permissions: only the payer can submit their settlement and only the recipient can confirm/reject it. Expense creator may correct eligible records; privileged correction workflows must be audited and cannot silently impersonate another member. Viewers are read-only for ordinary workspace operations, but may submit or confirm their own historical settlement obligations online. Invitation acceptance creates membership through a trusted transaction; role must not come from untrusted client input.

### 5.1 Membership lifecycle

- Unique `(workspace_id, user_id)` membership; retain historical member identity for accounting.
- Owner transfer is atomic, with a validated active successor; an owner cannot leave without transfer.
- Leaving/removal must not erase financial obligations. For MVP, block voluntary leave/removal while outstanding balances or open settlements exist; provide a clear explanation. Security suspension/revocation must still be possible through an audited exception with historical records preserved and an authorized resolution path.
- Membership revocation prevents all future server reads/writes. Offline copies cannot be remotely erased until reconnect; see section 10.
- Workspace deletion requires owner reauthentication, explicit confirmation and zero unresolved financial obligations/pending settlements; prefer archive. Retention and deletion policy must be decided before production, including account deletion and lawful handling of historical financial records.

## 6. Functional requirements — core collaboration

### FR-01 Authentication and personal profile

| ID | Requirement | Priority |
|---|---|---|
| AUTH-01 | Email register, verify, login, logout | P0 |
| AUTH-02 | Google OAuth and safe callback | P0 |
| AUTH-03 | Password reset and session expiry handling | P0 |
| AUTH-04 | Profile name/avatar and preferences | P0 |
| AUTH-05 | Onboarding and invitation continuation after login | P0 |
| AUTH-06 | Indonesian and English UI; theme light/dark/system | P0 |
| AUTH-07 | Account export/deletion flow with retention safeguards | P0 |
| AUTH-08 | Session/device management | P1 |

Acceptance: no open redirects; invalid or expired callback fails gracefully; profile creation is idempotent; user cannot assign platform role to self. First login requires connectivity. Offline unlock is limited to previously authenticated device/account state and must not claim a fresh server session.

### FR-02 Personal dashboard

| ID | Requirement | Priority |
|---|---|---|
| DASH-01 | List active/archived workspaces and own role | P0 |
| DASH-02 | My Tasks across authorized workspaces | P0 |
| DASH-03 | Upcoming deadlines, recent activity | P0 |
| DASH-04 | Aggregate payable/receivable per workspace and currency | P0 |
| DASH-05 | Offline/sync state and last successful refresh | P0 |
| DASH-06 | Favorites and global search | P1 |
| DASH-07 | Command palette | P2 |

Never net obligations across separate workspaces by default. Pending local expenses must be distinguished from confirmed server totals.

### FR-03 Workspace management

| ID | Requirement | Priority |
|---|---|---|
| WS-01 | Create/edit/archive/delete with lifecycle guards | P0 |
| WS-02 | Templates, icon, optional cover, title, description | P0 |
| WS-03 | Configurable modules | P0 |
| WS-04 | Private invitation link and room code | P0 |
| WS-05 | Invite expiration/revocation, rate limit and safe acceptance | P0 |
| WS-06 | Member list, role change, removal, leave, ownership transfer | P0 |
| WS-07 | Duplicate or export workspace | P1 |

Store hashed high-entropy invite tokens; a short human-entered code must be rate-limited and expire. Do not reveal private workspace details before authorization. Default invitation role is member (or explicitly configured viewer). Create workspace and owner membership atomically.

### FR-04 Kanban and tasks

| ID | Requirement | Priority |
|---|---|---|
| TASK-01 | Multiple boards, custom columns, reorder columns | P0 |
| TASK-02 | Task create/read/update/archive/delete with audit | P0 |
| TASK-03 | Drag and drop within/across columns; keyboard/touch alternatives | P0 |
| TASK-04 | Multiple assignees and member filters | P0 |
| TASK-05 | Start date, due date, priority, labels, description | P0 |
| TASK-06 | Checklist items/subtasks, progress | P0 |
| TASK-07 | Threaded comments, mentions, own comment edit/delete | P0 |
| TASK-08 | Private file attachments | P0 |
| TASK-09 | Optional estimated cost and linked actual expenses | P0 |
| TASK-10 | Filter and sort; My Tasks | P0 |
| TASK-11 | List/calendar views, undo eligible operations | P1 |
| TASK-12 | Timeline, dependencies, recurring tasks | P2 |

Default columns: To Do, In Progress, Done. Additional columns and semantic completed status configurable. A column title alone must not decide completion; store explicit completion metadata. Position ordering must be stable across devices with server-validated moves and deterministic tie breaking. Use a simple ranking strategy with transactional rebalancing when needed. Deleting nonempty columns requires moving or archiving cards, not silent data loss. Actual cost derives from linked expenses rather than independent editable totals.

### FR-05 Logistics

| ID | Requirement | Priority |
|---|---|---|
| LOG-01 | CRUD item, category, quantity and unit | P0 |
| LOG-02 | Assign PIC, deadline, notes | P0 |
| LOG-03 | Status pending/in_progress/ready, progress counter | P0 |
| LOG-04 | Optional estimated cost and derived actual cost | P0 |
| LOG-05 | Link item to task, create linked expense without repeated entry | P0 |
| LOG-06 | Reusable checklist templates and rental return tracking | P1 |

A task is an action; a logistics item is a required resource. Neither must imply that payment was made. Marking an item ready does not automatically create an expense. Zero-item progress must have an empty state rather than division by zero.

## 7. Financial management

### 7.1 Scope and money model

MVP uses IDR only, stored as integer rupiah (`bigint` in PostgreSQL). Use safe integer bounds or explicit bigint serialization in TypeScript; never use floating-point arithmetic for monetary allocation. A workspace records shared expenses, not bank balances. No payment gateway, wallet, transfer initiation, escrow or card data. Personal unshared expenses can be tracked by allocating solely to the responsible member; exclude them from shared-spend metrics as appropriate and label clearly.

### FR-06 Expenses and split bill

| ID | Requirement | Priority |
|---|---|---|
| EXP-01 | Record title, amount, date, category, payer, participants | P0 |
| EXP-02 | Equal split, selected members equal split | P0 |
| EXP-03 | Exact amount and weighted shares | P0 |
| EXP-04 | Optional link to task and/or logistics | P0 |
| EXP-05 | Multiple private receipt attachments | P0 |
| EXP-06 | Edit/void eligible expense with version checks and audit | P0 |
| EXP-07 | Filter and view expense history | P0 |
| EXP-08 | Offline create expense with provisional calculations | P0 |
| EXP-09 | Percentage splits, multiple payers, export reports | P1 |
| EXP-10 | Recurring expenses and receipt OCR | P2 |

**Invariants:**

1. Amount is positive and within a documented safe limit. Split allocations are nonnegative integers and sum exactly to total. At least one participant must have a positive allocation.
2. Payer and participants must be valid members of the same workspace; payer may be excluded from the split.
3. One expense has one payer in MVP. Participant membership is captured at creation; later joins do not retroactively change existing splits.
4. Expense + splits + audit + idempotency result commit together through a trusted transactional RPC. Client-supplied totals and permissions are revalidated at the server.
5. Use unique `(expense_id, member_id)`; enforce composite tenant references. Do not allow direct client writes that bypass financial invariants.
6. Each expense has one canonical record. It can be linked to a task and/or logistics item within the same workspace, but contributes once to workspace spending. Task/logistics subtotals can overlap and must not be summed to derive workspace spending.
7. Do not store `is_settled` per expense split as the source of truth. Settlements are independent transfers.
8. Before any settlement has been submitted in a workspace, authorized expense edits/voids may recalculate balances. Once settlement submissions exist, MVP freezes prior financial records against destructive edits; new expenses remain allowed. Corrections to locked expenses require a separately specified audited adjustment flow (P1); until then explain the restriction. Pending unsent edits must be revalidated on reconnect.

**Allocation rules:**

- Equal: distribute floor(total / count), then assign the remaining rupiah by a stable participant order (member ID or explicitly persisted ordering).
- Selected: same algorithm using selected participants only.
- Exact: require entered values to sum to the total.
- Weighted shares: positive integer weights; allocate floor(total × weight / sum(weights)), then largest remainder, with stable tie breaking. Use integer arithmetic.
- Never silently reassign remainder, accept zero denominator, allow negative shares or trust client-calculated totals without verification.

**Example:** Rp100.000 / 3 = Rp33.334 + Rp33.333 + Rp33.333. Rp160.000 paid by Azan and shared equally among four including Azan gives him Rp120.000 receivable before other expenses/settlements.

### FR-07 Settlement

For member i:

`balance_i = confirmed expense payments_i - confirmed expense allocations_i + confirmed settlement sent_i - confirmed settlement received_i`

Positive = should receive; negative = should pay. Sum of balances must equal zero per workspace/currency. Here confirmed expenses are server-accepted, non-void records; pending local entries are shown separately as provisional.

| ID | Requirement | Priority |
|---|---|---|
| SET-01 | Calculate balances and suggested transfer graph | P0 |
| SET-02 | Greedy debt simplification | P0 |
| SET-03 | Optional recipient-provided bank/e-wallet details with restricted access | P0 |
| SET-04 | Partial/full settlement, proof submission, cancellation before confirmation | P0 |
| SET-05 | Recipient confirms or rejects; history | P0 |
| SET-06 | Final summary and archive checks | P0 |
| SET-07 | Audited adjustment/reversal workflow | P1 |

Algorithm: separate positive and negative balances; match a debtor with a creditor, propose `min(abs(debt), credit)`, decrement both, repeat until zero. Deterministic ordering for reproducible proposals. Greedy simplifies transfers but is not guaranteed to produce the mathematical minimum number of transfers for all inputs.

Settlement states: `pending → submitted → confirmed` or `rejected`; eligible pending/submitted records can be cancelled according to authorization. A rejected record remains historical; resubmission creates a new attempt with idempotency. Only confirmed settlements affect balances. Submitted transfers reserve the relevant sender/recipient exposure to prevent competing suggestions or overpayment; reservations do not change ledger balance. Allow partial amounts. On submit and confirm, lock/revalidate relevant workspace financial state transactionally; no self-transfer, zero amount, wrong tenant, unauthorized confirmation, duplicate or excess payment. If balances change after a proposal, regenerate/validate rather than blindly executing it. Confirmed settlements are immutable in MVP. Reversal is a compensating record in P1, not deletion.

If a participant has already transferred externally but server validation fails, clearly show a disputed/unresolved payment requiring reconciliation; do not mark it paid or ask them to transfer again automatically. Suggested transfers are not actual payments. Payment details are optional, masked by default and visible only to eligible authorized counterparties; never log them or store them in offline cache by default.

### FR-08 Budget (P1)

Total workspace budget, category budgets, planned vs actual, per-member estimates, remaining budget, category analytics, 80% and over-budget alerts. Compute actuals from canonical expenses, not settlements (settlements redistribute costs). Budget warnings are informational, not hard transaction blocks unless a later explicit policy says otherwise.

## 8. Communication and productivity

| ID | Requirement | Priority |
|---|---|---|
| COM-01 | Contextual task comments, replies and mentions | P0 |
| COM-02 | Announcements, pinned posts, reactions | P1 |
| COM-03 | Group chat | P2 |
| CAL-01 | Workspace monthly/weekly calendar, events, task deadlines, personal calendar | P1 |
| CAL-02 | Reminders, ICS export / optional external integration | P1/P2 |
| NOTE-01 | Shared notes, rich text/Markdown, pin, basic version check | P1 |
| NOTE-02 | Offline notes and document history | P1/P2 |
| NOTE-03 | Simultaneous rich-text editing (CRDT) | P2 |
| FILE-01 | Private task attachments, receipts and transfer proofs | P0 |
| FILE-02 | File browser, folders, previews, quota indicator, offline download | P1 |
| ACT-01 | Workspace activity log and user-visible history | P0 |
| NOT-01 | In-app assignment, mention, invitation, expense and settlement notifications | P0 |
| NOT-02 | Deadline reminders, budget warnings, preferences and Web Push | P1 |

Comments are contextual rather than a general chat replacement. Escape/sanitize all user content; use safe rendering of rich text. Mentions refer to validated member IDs. Notifications must be deduplicated, scoped to the recipient and avoid leaking private content on lock screens. Activity logs record actor, action, entity and timestamp; financial audits include relevant safe version/change metadata and must not be client-editable.

## 9. Realtime requirements

- P0: tasks, logistics, expenses, comments and membership changes update authorized views without manual reload.
- P1: online presence; P2: typing/editing indicators.
- Subscribe only to authorized active workspace channels; unsubscribe on navigation, logout or membership change.
- Use server-committed events as invalidation/reconciliation signals; do not treat delivery as exactly-once, ordered or durable. Handle duplicates, missing events, reconnect and stale responses. A catch-up fetch or versioned delta restores authoritative state.
- Realtime updates must not overwrite unsynced local edits; compare versions and resolve conflicts.
- Target p95 propagation under 2 seconds on a defined normal test network; measure end-to-end, not just database event emission. This is a target, not a guarantee.

## 10. Offline-first specification

### 10.1 Capability matrix

| Operation | Offline after download | Release |
|---|---|---|
| Launch shell, view downloaded board/logistics/expenses | Yes | P0 |
| Create/edit/move task, update checklist/logistics | Yes, queued | P0 |
| Create expense and calculate provisional splits | Yes, queued | P0 |
| Edit/delete existing expense | Online only for MVP | P0 guard |
| View provisional balances and suggested transfers | Yes, clearly labelled | P0 |
| Submit/confirm settlement, invite, change membership, delete workspace | Online only | P0 |
| Read cached comments; write comments/notes | Read P0; queued write P1 | P0/P1 |
| Capture receipt offline | P1 local blob queue; online upload in P0 | P1 |
| Fetch new remote changes, fresh login | No | P0 guard |

Offline is not peer-to-peer: two devices without internet do not see each other's changes until synchronization. User must first authenticate and download workspace data; browser storage may be evicted. No promise of sync while the app is closed on all browsers.

### 10.2 Architecture and mutation lifecycle

- Service worker caches versioned public shell/static assets; private data lives in account/workspace-scoped IndexedDB via Dexie. Never blanket-cache authenticated HTML, API responses, session tokens, payment details or signed URLs in shared Cache Storage.
- Local entities have stable UUIDs, server versions and local pending markers. Store a confirmed snapshot plus pending overlay, or equivalent deterministic representation. IndexedDB is durable local storage; in-memory state is not the outbox.
- In one IndexedDB transaction, update local view and enqueue mutation with `operation_id`, account/workspace, entity ID, action, payload, base version, dependencies, creation time, attempt count and status.
- On active app launch/reconnect and manual sync, verify session and membership, submit queued operations in dependency order, using a single sync leader or safe coordination across tabs.
- Server validates access and business rules; unique `(actor_id, operation_id)` and payload fingerprint ensure repeated requests return the same result without duplicate effect. Reusing an ID with different payload is rejected. Commit idempotency and mutation atomically.
- Pull latest data after accepted writes and apply only newer versions. Remove/compact acknowledged entries only after durable local reconciliation. Retry transient network/5xx errors with bounded exponential backoff and jitter; pause on auth errors, permission rejection, validation failure or conflict. Show actionable status and preserve recoverable unsent data.
- Handle offline create followed by edit/move and dependent records, network loss after server commit but before response, duplicate tabs, server delete, service worker upgrade and storage quota errors.
- Background Sync is optional progressive enhancement. Reliable foreground and manual sync required.

### 10.3 Conflicts

| Conflict | Required resolution |
|---|---|
| Two independent creates | Preserve both, using stable IDs |
| Same task, non-overlapping fields | Merge only when verified against common base; otherwise prompt |
| Same field changed | Compare server/local versions; user chooses or revises |
| Concurrent move | Server validates destination/rank and returns conflict or deterministic safe order |
| Delete vs edit | Tombstone wins visibility; show recoverable local copy, no silent resurrection |
| Finance conflict | Reject stale writes; require review, never blind last-write-wins |
| Removed member | Reject sync, purge inaccessible cached content after reconnect; do not restore membership |
| Retry after ambiguous commit | Return canonical idempotent response |

### 10.4 Local security and UX

Clear account-scoped private cache on logout/account switch after warning about unsynced writes; allow sync/export of eligible local drafts before signout where safe, or explicit discard. Do not retain sensitive data across users. On reconnect, revoke access and clear affected caches promptly. Do not claim revocation while offline or encryption guarantees not implemented. Offer download/remove workspace offline, storage usage and last sync information. Show `Offline`, `Pending changes`, `Syncing`, `Synced`, `Conflict`, `Sync failed`, and `Sign in to sync`; never display synced if server has not acknowledged changes.

## 11. Data model — conceptual baseline

Use migrations, foreign keys, explicit constraints, timestamps, indexes and server-managed versions. IDs UUID unless a justified alternative. Retain historical membership and financial records. Core proposed 33 tables (not a final physical ERD):

| Domain | Tables |
|---|---|
| Identity | profiles, user_preferences |
| Workspace | workspaces, workspace_members, workspace_invites, workspace_modules |
| Boards | boards, board_columns |
| Tasks | tasks, task_assignees, task_checklist_items, task_comments |
| Labels | labels, task_labels |
| Logistics | logistics_items |
| Expenses | expenses, expense_splits, expense_categories |
| Settlement | settlements, payment_methods |
| Budget | budgets, budget_categories |
| Calendar | calendar_events |
| Documents | notes, attachments |
| Communication | announcements, notifications |
| System | activity_logs, sync_operations |
| Administration | feedback, analytics_events |
| Push | push_subscriptions, notification_preferences |

### 11.1 Key relational requirements

- profiles.id references auth.users.id; define account deletion and historical anonymization behavior explicitly.
- workspaces 1:N workspace_members; profiles 1:N workspace_members; unique workspace/user pair.
- workspaces 1:N boards; boards 1:N board_columns; board_columns 1:N tasks. Task workspace/board/column references must agree.
- tasks M:N workspace_members via task_assignees; tasks M:N labels via task_labels. All linked entities must belong to same workspace.
- tasks 1:N checklist items/comments; comment parent must belong to same task.
- logistics_items belongs to workspace and optionally a linked task; PIC references workspace_members.
- expenses belongs to workspace; payer references workspace_members; optional task_id and logistics_item_id both tenant-validated.
- expenses 1:N expense_splits; each split references a workspace member. Split sum invariant checked transactionally, not solely by row CHECK.
- settlements references workspace, sender and recipient membership; sender != recipient; positive amount, explicit status transitions and timestamps.
- attachments use explicit parent references and exactly one valid parent per record (task, expense, settlement, or later note/workspace); avoid unconstrained polymorphic foreign keys. Private object path scoped by workspace and validated metadata.
- sync_operations stores server idempotency key, fingerprint and safe result; no unbounded sensitive raw payload logs. Retention must cover supported retry window.

Add composite tenant FK/unique keys where useful; index workspace membership, workspace foreign keys, task order/status, due dates, expense dates, settlement status and sync lookups. Define deletion behavior per relationship; avoid cascades that destroy audit/accounting data. A detailed ERD, data dictionary, migration/RLS tests and final table count are required before production. Do not create all 33 tables in Phase 1.

## 12. Technical architecture and baseline stack

Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui/Radix primitives, Lucide icons, Motion/CSS (lightweight), dnd-kit, Supabase Auth/PostgreSQL/RLS/Realtime/Storage, Dexie IndexedDB, TanStack Query (online queries/invalidation), Zustand only for ephemeral UI state, Zod, React Hook Form, Recharts (lazy), Tiptap (P1 lazy), service worker + manifest, Web Push/VAPID + Supabase Cron (P1), Vitest, Testing Library, Playwright, Vercel, GitHub. Pin compatible stable package versions during initialization and record lockfile. Verify current library docs when implementing; no specific latest version claimed here.

Feature-based organization: `src/app`, `src/features/{auth,workspaces,boards,tasks,logistics,finance,settlements,sync,...}`, `src/components/ui`, `src/lib/{supabase,db,validation}`, `src/types`, `supabase/migrations`, `tests`, `docs`. Separate pure financial/sync domain functions from UI and transport. Use server-side validation and RLS as defense in depth. Avoid redundant state stores: IndexedDB/local projection owns offline domain data; TanStack Query manages server fetch state; Zustand owns UI-only preferences/state. Never expose service-role keys. Use server-only modules for privileged jobs; normal user writes remain authenticated and authorized.

## 13. Security, privacy and reliability

| Threat | Required control |
|---|---|
| Cross-tenant access / IDOR | RLS + tenant-aware FK + server authorization; tests with multiple real users |
| Self-promoted roles | Restrict direct role writes; trusted owner/admin procedures |
| Invite guessing | Hashed random tokens, expiry, revoke, rate limiting |
| Invalid financial writes | Transactional RPC, constraints, locking, version checks |
| Duplicate writes | Idempotency keys and atomic commit |
| Private file exposure | Private bucket, storage policies, authorized short-lived signed access, MIME/size limits |
| XSS / injection | Parameterized queries, validation, sanitization, safe content rendering |
| Session / redirect abuse | Secure callback validation, session handling, CSRF protections as appropriate |
| Secret exposure | Server-only env, gitignore, secret scanning, redacted logs |
| Local data leakage | Per-account/workspace cache, purge on logout/revocation, limited sensitive caching |
| Audit manipulation | Append-only server-created logs, restricted access |
| Abuse / quotas | Rate limits, bounded uploads, pagination and retry limits |

Enable RLS on every exposed user/tenant table; deny by default. Test SELECT/INSERT/UPDATE/DELETE, RPC and storage with nonmembers, viewers, removed members, anonymous and normal users. Avoid recursive RLS helper errors and insecure SECURITY DEFINER functions: fixed search_path, explicit qualification, narrow grants and validated auth.uid(). Separate staging/production credentials. Backups, restoration and data retention must be verified against hosting tier before public release. Do not imply absolute security or guaranteed data recovery.

## 14. Platform administration (P1)

Operational dashboard with user/workspace counts, usage metrics, feedback, sync failures, error monitoring, storage usage, moderation, feature flags and administrative audit. Provide only necessary aggregated/metadata views; no universal access to private workspace content. Basic safe operational logs and error handling are P0 even if full admin UI is P1. Subscription administration P2. Consent/privacy disclosure and minimal analytics instrumentation before enabling analytics.

## 15. Routes and UX

Route names are an initial convention; preserve links or migrate intentionally.

- Public: `/`, `/features`, `/privacy`, `/terms`, `/login`, `/register`, `/auth/callback`, `/join/[token]`.
- Personal: `/dashboard`, `/workspaces`, `/workspaces/new`, `/my-tasks`, `/my-finances`, `/inbox`, `/settings` (account, appearance, offline, notifications, payment info). Calendar P1.
- Workspace: `/w/[workspaceId]`, `/boards/[boardId]`, task detail route/modal, `/logistics`, `/finance/expenses`, `/finance/balances`, `/finance/settlements`, `/members`, `/activity`, `/settings`; later `/finance/budget`, `/calendar`, `/notes`, `/files`. All workspace subpaths are nested under `/w/[workspaceId]`.
- Admin (P1): `/admin`, `/admin/users`, `/admin/workspaces`, `/admin/analytics`, `/admin/feedback`, `/admin/health`, `/admin/audit`.

Use clear loading, empty, error, permission-denied, offline and conflict states. On desktop use workspace switcher + sidebar and main content; mobile uses personal bottom navigation, contextual workspace navigation and accessible board scrolling/list fallback. Details in design system. Avoid placeholder links that pretend to perform unfinished features.

## 16. Non-functional and acceptance requirements

| Category | Target / release criterion |
|---|---|
| Performance | LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 at p75 where field data exists; lab baseline before launch |
| Realtime | p95 ≤2s on a documented normal network test scenario |
| Accessibility | Target WCAG 2.2 AA, keyboard/touch navigation, reduced motion, contrast checks |
| Responsive | 320px to large desktop; no page-level unintended horizontal overflow (board may scroll in its own region) |
| Reliability | No duplicate expenses on retries; balances sum to zero; local writes survive reload |
| Browsers | Current supported Chrome/Edge/Firefox/Safari tested; feature-detect PWA capabilities and show fallbacks |
| Security | No known unresolved critical/high-risk authorization or financial-integrity defects |
| Code quality | Lint, typecheck, unit/integration/E2E and production build pass |

MVP release scenarios:

- [ ] Register/login/logout/reset/OAuth and invitation continuation work.
- [ ] Create workspace with exactly one owner; join, role changes, transfer and leave guards work.
- [ ] Nonmembers, viewers and removed users cannot bypass RLS/RPC/storage restrictions.
- [ ] Kanban create/reorder/move, assignments, checklist, comments and attachment work across two accounts.
- [ ] Linked task/logistics expense is recorded once; split modes and Rp1 remainders are correct.
- [ ] Financial balance invariant holds; partial settlements and recipient-only confirmation work; duplicate confirm is harmless.
- [ ] Previously downloaded workspace loads offline; local tasks/expenses persist across reload; offline status is truthful.
- [ ] Reconnect sync handles retry-after-commit, conflict, revoked permission, two tabs and server catch-up.
- [ ] Private data not exposed through shared caches or public storage; logout/account switch handles pending work.
- [ ] PWA installability and offline shell verified on target browser/device; unsupported features degrade gracefully.
- [ ] Mobile/tablet/desktop UAT, keyboard DnD alternative and reduced motion tested.
- [ ] Staging and production configuration reviewed; actual test/build/deploy evidence recorded.

## 17. Monetization and out of scope

Free beta first. Hypotheses for later testing: a free plan with 3 active workspaces/10 members each; paid workspace or subscription with higher limits, export, advanced budget and optional OCR. Rp29.000/month is a prior brainstorming hypothesis, not approved pricing. Never lock users out of financial history or prevent settlement because a plan expires. No billing implementation until a pricing decision is made.

Out of MVP: payment gateway/wallet, bank integration, voice/video calls, full chat, AI chatbot/OCR, marketplace, enterprise ERP, native apps, simultaneous text coediting, advanced billing. No feature is considered implemented until tested.

## 18. Decisions and open issues

**Agreed direction:** Serencana name; collaborative Groupware + finances + logistics; offline capability; Warm Dark Editorial; lightweight animations later.

**Proposed engineering decisions:** four workspace roles, three application roles, Indonesian/English, IDR-only MVP, 33-table conceptual model, server-authoritative financial ledger, conservative financial edit lock after settlement submission, foreground sync plus optional background enhancement. These are working defaults to validate before coding affected modules. Calendar, budget, notes and full admin UI are post-MVP to keep the first release feasible.

**Open before production:** exact data retention/account deletion policy, final expense correction/reconciliation model, suspension/financial obligation resolution, workspace/member/storage quotas, locale/timezone conventions (store instants UTC; display workspace/user timezone), storage tier/backups, production domain and brand/trademark clearance. Name was selected for planning; legal trademark and domain availability are not certified. No external registrations or deployment have been performed.
