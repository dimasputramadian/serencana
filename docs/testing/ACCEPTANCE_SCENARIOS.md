# Serencana — Acceptance Scenarios (MVP & Phase Gates)

Version 1.0 · Phase 00 Planning Baseline

## 1. Multi-Tenant & Security Acceptance Scenarios
- **AS-SEC-01 (Cross-Tenant IDOR):** User A (Owner of Workspace 1) attempts to create an expense in Workspace 1 referencing `task_id` from Workspace 2 (where User A is not a member, or even where User A *is* a member). **Expected:** Rejected by composite FK / RPC tenant check.
- **AS-SEC-02 (Role Escalation):** User B (`member`) sends direct Supabase `UPDATE` to `profiles.app_role = 'super_admin'` or `workspace_members.role = 'owner'`. **Expected:** Rejected by RLS/column trigger.
- **AS-SEC-03 (Viewer Write Guard):** User C (`viewer`) attempts to insert a task, edit logistics, or record an expense via RPC/API. **Expected:** `403` / RLS rejection.
- **AS-SEC-04 (Private Attachment):** User D (non-member) requests signed URL or downloads object from `<workspace1_id>/receipts/...`. **Expected:** Denied by Storage policy and server check.
- **AS-SEC-05 (Account Switch Cache Purge):** User A logs out with 1 pending offline task (warned & discarded/synced), User B logs in on same browser. **Expected:** Zero Workspace 1 records visible in IndexedDB or UI.

## 2. Financial & Settlement Acceptance Scenarios
- **AS-FIN-01 (Linked Cost No Double Count):** Task T1 (`estimated_cost = Rp150.000`) is linked to Logistics L1. Expense E1 (`Rp160.000`) links to both T1 and L1. **Expected:** Workspace total spend = `Rp160.000` (not `Rp320.000`).
- **AS-FIN-02 (Zero-Sum Invariant):** After 20 random expenses (equal, selected, exact, weighted) and 5 partial/confirmed settlements, query workspace net balances. **Expected:** `SUM(net_balance) == 0`.
- **AS-FIN-03 (Recipient-Only Confirmation):** Budi submits settlement `Rp40.000` to Azan (`submitted`). Budi attempts to confirm it, and Owner Dimas attempts to confirm it. **Expected:** Both rejected; only Azan (`recipient_id`) can confirm.
- **AS-FIN-04 (Conservative Edit Lock):** After Budi submits a settlement, Azan tries to edit an earlier expense. **Expected:** Blocked with clear explanation that prior expenses are locked once settlement submission exists in MVP.
- **AS-FIN-05 (Offline Settlement Guard):** User goes offline and attempts to confirm or submit a settlement. **Expected:** Disabled/blocked with clear online-only explanation.

## 3. Offline & Realtime Acceptance Scenarios
- **AS-OFF-01 (Offline Persistence & Dependency Order):** Offline user creates Task T2, adds checklist item to T2, and moves T2 to `In Progress`. Closes browser, reopens offline, then reconnects. **Expected:** All 3 queued operations flush in dependency order (`create` → `checklist` → `move`) with zero duplicates.
- **AS-OFF-02 (Retry After Lost Response):** Simulate network drop after PostgreSQL commits `record_expense_with_splits` but before HTTP 200 reaches client. Client retries with same `operation_id`. **Expected:** Server returns cached canonical result; only 1 expense row exists.
- **AS-OFF-03 (Removed Member Reconnect):** User B is removed by Owner while User B is offline with a queued task edit. User B reconnects. **Expected:** Server rejects queued write (`403`), client shows rejection notice and purges Workspace 1 from local IndexedDB.
- **AS-RT-01 (Two-Context Realtime & Dirty Protection):** Context 1 and Context 2 view same board. Context 2 has unsynced local edit on Card A; Context 1 updates Card B and Card A. **Expected:** Card B updates live in Context 2 (≤ 2s target); Card A's dirty local edit is preserved for conflict resolution rather than silently overwritten.

## 4. Accessibility & Responsive Acceptance Scenarios
- **AS-UX-01 (Keyboard-Only Kanban):** User moves a card from `To Do` to `In Progress` using only keyboard (`Tab`, `Space`/Arrow keys or `Pindahkan ke…` menu). **Expected:** Card moves, rank updates, focus preserved.
- **AS-UX-02 (Viewport Matrix):** Verify `/`, `/dashboard`, `/w/[id]/boards/[id]`, `/w/[id]/finance/expenses` at `320px`, `390px`, `768px`, `1024px`, `1440px`. **Expected:** No unintended page-level horizontal overflow; 44×44px touch targets on primary mobile controls.
