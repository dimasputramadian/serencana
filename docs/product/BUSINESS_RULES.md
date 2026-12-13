# Serencana — Business Rules & Invariants

Version 1.0 · Phase 00 Planning Baseline

This document consolidates all mandatory business rules and invariants from `PRD.md` and `AGENTS.md`. Any violation must be rejected at the server/database boundary.

## 1. Multi-Tenancy & Workspace Rules
- **BR-MT-01 (Strict Tenant Isolation):** Every workspace-scoped entity (`boards`, `tasks`, `logistics_items`, `expenses`, `settlements`, `attachments`, etc.) belongs to exactly one `workspace_id`. Cross-workspace references are forbidden and enforced via composite foreign keys or transactional RPC checks.
- **BR-MT-02 (Single Active Owner):** Every active workspace has at most one active `owner` enforced by a partial unique index, and transactional ownership rules ensure an active workspace always has **exactly one** active `owner`. An owner cannot leave or be removed without first completing an atomic ownership transfer to another active member.
- **BR-MT-03 (Non-Destructive Module Disabling):** Disabling a module hides it from active creation flows without deleting historical data. `finance` cannot be disabled while unresolved balances (`balance != 0`) or `pending`/`submitted` settlements exist.
- **BR-MT-04 (Invite Security):** Invite tokens are high-entropy random values stored as cryptographic hashes (`token_hash`). Short room codes are rate-limited and time-bounded. Role is determined by the invite record, never by client input.

## 2. Membership & Lifecycle Guards
- **BR-MEM-01 (Historical Preservation):** Removing or leaving a member transitions `workspace_members.status` to `removed` or `left` rather than hard-deleting the row, preserving financial attribution and audit trails.
- **BR-MEM-02 (Financial Exit Guard):** In MVP, voluntary leave or ordinary member removal is blocked if the member has `net_balance != 0` or is party to any `pending`/`submitted` settlement. Security suspension/revocation remains possible via audited owner/admin exception without erasing financial history.
- **BR-MEM-03 (Workspace Deletion Guard):** Workspace deletion requires zero unresolved balances (`all balances == 0`), zero `pending`/`submitted` settlements, owner reauthentication, and explicit typed workspace name confirmation. Archiving is preferred.

## 3. Kanban & Logistics Rules
- **BR-KAN-01 (Explicit Completion Metadata):** Column completion is determined by `board_columns.is_completed` boolean, never by matching column title strings like `"Done"`.
- **BR-KAN-02 (Non-Empty Column Deletion):** Deleting a column that contains active tasks is blocked unless tasks are atomically moved to another column or archived.
- **BR-LOG-01 (Resource vs Payment Separation):** A logistics item represents a required resource (`pending`, `in_progress`, `ready`). Marking an item `ready` never implies payment or auto-creates an expense.
- **BR-LOG-02 (Zero-Item Progress):** Logistics progress calculation must guard against division by zero when `total_items == 0`, rendering an empty state.

## 4. Financial Engine Rules (Integer IDR)
- **BR-FIN-01 (Integer IDR Only):** All monetary amounts are stored as PostgreSQL `bigint` integer Indonesian Rupiah (`IDR`), the sole currency supported for MVP. Floating-point arithmetic is strictly prohibited in money allocation. PostgreSQL `bigint` and JS `BigInt`/safe integers must use documented string/safe-integer serialization across API boundaries.
- **BR-FIN-02 (Positive Bounds):** Expense and settlement amounts must be strictly positive (`amount > 0`) and within a documented safe integer ceiling (e.g., `<= 1_000_000_000_000` IDR = 1 Trillion IDR, well within JS `Number.MAX_SAFE_INTEGER` `9,007,199,254,740,991` and PG `bigint`).
- **BR-FIN-03 (Exact Split Sum):** For every non-void expense, `SUM(expense_splits.amount) == expenses.amount`, every split `amount >= 0`, and at least one participant has `amount > 0`.
- **BR-FIN-04 (Deterministic Remainder):** Equal, selected-member, and weighted splits allocate `floor` integer shares and distribute the remainder `+1` IDR deterministically (by stable participant order for equal/selected, and largest remainder with stable member ID tie-breaking for weighted).
- **BR-FIN-05 (No Double Counting):** An expense may link to a `task_id` and/or `logistics_item_id` within the same workspace, but has one canonical `expenses` row and contributes once to workspace total spend.
- **BR-FIN-06 (No Per-Split Settlement Flag):** `expense_splits` does not store `is_settled`. Settlements are independent workspace-level transfers.
- **BR-FIN-07 (Conservative Financial Edit Lock):** Before any settlement is submitted in a workspace, eligible expenses may be edited/voided with version checks. Once any `settlement` reaches `submitted` or `confirmed` in that workspace, prior expenses are locked against destructive edits/voids in MVP (new expenses remain allowed).
- **BR-FIN-08 (Canonical Balance Formula):**
  `Net Balance_i = Confirmed Paid_i - Confirmed Owed_i + Confirmed Settlements Sent_i - Confirmed Settlements Received_i`
  Across any workspace, `SUM(Net Balance_i) == 0` at all times.
- **BR-FIN-09 (No Implicit Cross-Workspace Netting):** Balances are strictly per-workspace. Personal dashboard displays aggregate payable/receivable without netting debts from Workspace A against credits in Workspace B.

## 5. Settlement Rules
- **BR-SET-01 (Online-Only Settlement Mutations):** Submitting, confirming, rejecting, or cancelling a settlement is strictly online-only. Offline settlement confirmation is prohibited.
- **BR-SET-02 (Actor Isolation):** `sender_id != recipient_id`. Only `sender_id` may submit or cancel; only `recipient_id` may confirm or reject.
- **BR-SET-03 (Reservation & Overpayment Guard):** `submitted` settlements reserve sender/recipient exposure to prevent competing suggestions or overpayment, without altering confirmed ledger balances until `confirmed`.
- **BR-SET-04 (Confirmed Immutability):** Confirmed settlements are immutable in MVP. Rejected settlements remain in history; retrying creates a new settlement attempt.

## 6. Offline & Realtime Rules
- **BR-OFF-01 (Account-Scoped Local Storage):** IndexedDB databases/stores are scoped by `user_id` and purged on logout or account switch (after warning if unsynced outbox items exist).
- **BR-OFF-02 (Idempotent Mutations):** Every queued write carries a client-generated UUID and `operation_id`. Server deduplicates via `UNIQUE (actor_id, operation_id)` with payload fingerprint verification.
- **BR-OFF-03 (No Blind LWW on Finance):** Financial conflicts reject stale writes and require user review; never silently overwrite financial records.
- **BR-RT-01 (Invalidation, Not Truth):** Realtime events trigger targeted reconciliation/catch-up; they never overwrite dirty local outbox state.
