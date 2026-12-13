# Serencana — User Journeys & Scope Analysis

Version 1.0 · Phase 00 Planning Baseline

## 1. Product Scope Summary

Serencana is an offline-capable collaborative groupware SaaS ("Banyak kepala. Satu rencana." / "Plan. Work. Split. Together.") built around five primary differentiators:

1. **Modular Workspaces:** Multiple independent workspaces under one account with template-driven module enablement (`board`, `logistics`, `finance`, `budget`, `calendar`, `notes`, `files`).
2. **Connected Task & Expense System:** Tasks and logistics items link directly to canonical expenses without duplicate entry or double counting.
3. **Smart Financial Settlement:** Integer IDR split allocation, canonical net balance calculation, greedy debt simplification, and recipient-only online settlement confirmation.
4. **Offline-First Collaboration:** Account-scoped IndexedDB snapshots, durable mutation outbox, server idempotency, version checks, and explicit conflict resolution.
5. **Realtime Groupware:** Authorized workspace channels using server-committed events as invalidation/reconciliation signals without overwriting unsynced local edits.

### 1.1 Scope Boundaries

- **MVP Scope (P0 — V0.1, V0.2, V1.0):**
  - Authentication & profile (`AUTH-01` to `AUTH-07`): email/password, Google OAuth, safe callback, onboarding, ID/EN locale, light/dark/system theme, account export/deletion guards.
  - Personal dashboard (`DASH-01` to `DASH-05`): workspace list, My Tasks, deadlines/activity, per-workspace payable/receivable, offline/sync status.
  - Workspace & membership (`WS-01` to `WS-06`): CRUD, templates, modules, hashed invite links + rate-limited room codes, role management, atomic ownership transfer, leave/archive/delete guards.
  - Kanban & tasks (`TASK-01` to `TASK-10`): multiple boards, custom columns with explicit completion metadata, stable persistent ordering, keyboard/touch DnD + move menu, multiple assignees, dates, priorities, labels, checklists, threaded comments/mentions, private attachments, linked expenses.
  - Logistics (`LOG-01` to `LOG-05`): item CRUD, category, quantity/unit, PIC, deadline, status (`pending`/`in_progress`/`ready`), progress counter, estimated vs derived actual cost, task link, convert-to-expense draft.
  - Finance & split bill (`EXP-01` to `EXP-08`): integer IDR (`bigint`), equal/selected/exact/weighted splits, payer exclusion, deterministic remainder, linked task/logistics, private receipts, edit/void with lock guard after settlement submission, offline create with provisional balances.
  - Settlement (`SET-01` to `SET-06`): canonical net balance, greedy debt simplification, optional restricted payment details, partial/full settlement, proof submission, recipient-only confirm/reject, cancellation, archive guard.
  - Realtime & offline (`P0`): workspace channels, catch-up, account-scoped Dexie snapshots, durable outbox, idempotency, conflict UX, PWA shell.
  - Core collaboration (`COM-01`, `FILE-01`, `ACT-01`, `NOT-01`): contextual comments/mentions, private attachments, append-only activity logs, in-app notifications.

- **Post-MVP Scope (P1 — V1.1):**
  - `AUTH-08` (session/device management), `DASH-06` (favorites/global search), `WS-07` (duplicate/export workspace), `TASK-11` (list/calendar views, undo), `LOG-06` (templates, rental return tracking), `EXP-09` (percentage splits, multiple payers, exports), `SET-07` (audited financial adjustment/reversal workflow), `FR-08` (budgets & alerts), `COM-02` (announcements), `CAL-01`/`CAL-02` (calendar & reminders), `NOTE-01`/`NOTE-02` (shared notes), `FILE-02` (file browser/offline download), `NOT-02` (Web Push/VAPID + cron reminders), `ACT`/Platform Admin UI (`/admin/*`).
  - Offline comment/note writes and offline receipt blob queue.

- **Future / Demand-Validated Scope (P2 — V2.x):**
  - `DASH-07` (command palette), `TASK-12` (timeline, dependencies, recurring tasks), `EXP-10` (recurring expenses, receipt OCR), `COM-03` (group chat), `NOTE-03` (CRDT simultaneous co-editing), monetization/subscriptions.

- **Explicit Out-of-Scope:**
  - Payment gateway, e-wallet, bank transfer initiation, escrow, or card storage.
  - Voice/video calls, full enterprise ERP, native mobile apps, marketplace.
  - Silent overwriting of conflicting financial records or automatic cross-workspace debt netting.

---

## 2. Critical User Journeys

### Journey 1: Onboarding & Invitation Acceptance (`AUTH-01`..`05`, `WS-04`..`05`)
1. **Trigger:** User clicks private invite link `/join/[token]` or enters room code.
2. **Unauthenticated:** System preserves validated invite token/intent across login/register/Google OAuth (`/auth/callback`) without revealing private workspace name, members, or financials.
3. **Authenticated:** User sees minimal safe invitation prompt and confirms join.
4. **Server Action / RPC:** Validates token hash, expiry, revocation status, workspace status (not archived/deleted), and rate limit; atomically creates `workspace_members` row with invite-configured role (`member` or `viewer`—never `owner` or client-supplied role) and records `activity_logs`.
5. **Failure States:** Expired, revoked, rate-limited, or already-used invite shows clear actionable message without leaking workspace metadata.

### Journey 2: Workspace Setup & Module Configuration (`WS-01`..`03`)
1. **Trigger:** Authenticated user navigates to `/workspaces/new`.
2. **Action:** Selects template (e.g., *Hiking & Camping*), enters title, icon, description, and reviews enabled modules (only P0-released modules are selectable/active).
3. **Server RPC:** Atomically creates `workspaces`, `workspace_members` (`owner`), `workspace_modules`, and default board (`To Do`, `In Progress`, `Done` with `is_completed = true` on `Done`).
4. **Redirect:** Navigates to `/w/[workspaceId]`.

### Journey 3: Collaborative Kanban & Linked Logistics (`TASK-01`..`09`, `LOG-01`..`05`)
1. **Action:** Owner/Admin/Member creates a task ("Sewa tenda 4P"), assigns Azan, sets due date and estimated cost (`Rp150.000`).
2. **Logistics:** Member creates logistics item ("Tenda kapasitas 4 orang", qty 1 unit), links it to the task, assigns PIC, and updates status from `pending` → `in_progress` → `ready`.
3. **Invariant:** Marking logistics `ready` updates progress counter only; it does **not** create an expense or imply payment.
4. **Bridge:** Clicking `Catat pengeluaran` on the task or logistics item opens the expense form pre-populated with title, linked `task_id`/`logistics_item_id`, and estimated amount as a draft—nothing is saved until confirmed.

### Journey 4: Shared Expense & Split Calculation (`EXP-01`..`08`)
1. **Action:** Azan records `Rp160.000` expense for tent rental, selects himself as payer, selects 4 of 5 workspace members (excluding the 5th), and chooses Equal Split (`Rp40.000` each).
2. **Validation:** Client validates integer IDR > 0, valid workspace members, and exact split sum.
3. **Server RPC:** Re-validates membership, tenant alignment of `task_id`/`logistics_item_id`, idempotency key, and split sum inside one PostgreSQL transaction; inserts `expenses`, `expense_splits`, `activity_logs`, `notifications`, and `sync_operations`.
4. **Result:** Workspace total spend increases by `Rp160.000` (counted once even if linked to both task and logistics). Azan's net balance becomes `+Rp120.000`; the 3 other participants become `-Rp40.000` each; the 5th member remains `Rp0`.

### Journey 5: Offline Field Expense & Reconnect Sync (`EXP-08`, `Offline P0`)
1. **Precondition:** User previously opened workspace online, triggering local snapshot download into account-scoped IndexedDB.
2. **Offline:** User creates a task update and a new expense (`Rp90.000`). Both are written in a single IndexedDB transaction to local projection + durable outbox with client UUID, `operation_id`, and `base_version`. UI shows `Pending changes` and labels provisional balances separately from server-confirmed totals.
3. **Reconnect:** Sync leader verifies session & membership, flushes outbox in dependency order. Server deduplicates via `(actor_id, operation_id)` and payload fingerprint.
4. **Conflict / Revocation:** If user was removed while offline, server rejects sync and client purges inaccessible workspace cache. If a task was edited concurrently, conflict dialog compares local vs server values; financial records never use blind last-write-wins.

### Journey 6: Greedy Debt Simplification & Recipient-Only Settlement (`SET-01`..`06`)
1. **Proposal:** System computes canonical balances from server-confirmed non-void expenses and confirmed settlements, then runs deterministic greedy matching to suggest transfers (e.g., Budi → Azan `Rp40.000`).
2. **Submit:** Budi (debtor) optionally views Azan's masked payment method (authorized counterparties only), transfers externally via bank/e-wallet, and submits settlement online (`status = submitted`) with optional proof attachment. Submission reserves Budi→Azan exposure and locks prior workspace expenses against destructive edits in MVP.
3. **Confirm:** Only Azan (recipient) can click Confirm or Reject online. Confirming transitions `submitted → confirmed` atomically, updates net balances (`sum = 0`), and logs immutable audit trail.
4. **Archive Guard:** Owner can archive/delete workspace only when all balances equal zero and no `pending`/`submitted` settlements remain (delete also requires reauthentication + typed name).
