# Serencana — Multi-Tenant Architecture

Version 1.0 · Phase 00 Planning Baseline

## 1. Tenant Isolation Model
Every user account (`profiles`) can belong to zero or more independent `workspaces`. A workspace is the strict tenant boundary:
- **No Global Workspace Access:** Application roles (`admin`, `super_admin`) do **not** bypass workspace RLS to read private tasks, notes, receipts, or expenses.
- **Composite Tenant Foreign Keys:** Core tables expose `UNIQUE (workspace_id, id)` so child tables enforce `FOREIGN KEY (workspace_id, parent_id)` at the PostgreSQL level, preventing cross-workspace ID injection.
- **Module Access Control:** `workspace_modules` tracks enabled modules per workspace. Only `owner` can toggle modules; `finance` cannot be disabled while unresolved balances or pending/submitted settlements exist.

## 2. Membership & Ownership Lifecycle
- **Creation:** `create_workspace_with_owner` RPC atomically creates `workspaces`, `workspace_members` (`role = 'owner', status = 'active'`), `workspace_modules`, and the default board.
- **Single Owner Invariant:** A partial unique index `uq_workspace_single_owner ON workspace_members (workspace_id) WHERE role = 'owner' AND status = 'active'` enforces at most one active owner. Creation, transfer, leave, removal, and archival RPCs must also preserve at least one active owner for every active workspace, under a workspace row lock. The index alone does not enforce existence.
- **Ownership Transfer:** Atomic RPC verifies caller is active `owner`, target is active member in the same workspace, demotes caller to `admin`, promotes target to `owner`, updates `workspaces.owner_id`, and logs `activity_logs`.
- **Invitation Lifecycle:**
  - Tokens are 256-bit random values; only `SHA-256(token)` is stored in `workspace_invites.token_hash`.
  - Room codes (if enabled) are rate-limited per IP/user and short-lived.
  - `accept_workspace_invite` RPC validates expiry, revocation, `max_uses`, and workspace active status; inserts/reactivates `workspace_members` with the invite's pre-configured role (`member` or `viewer`).
- **Removal & Leave:** Transitions `status` to `'removed'` or `'left'`. Blocked in MVP if `net_balance != 0` or open settlements exist (except audited security revocation).
- **Archive & Delete:** Archive sets `archived_at` (read-only). Delete requires zero balances, zero open settlements, owner reauthentication, and typed workspace name confirmation.

## 3. Conceptual RLS Policies (Non-Recursive)

To avoid infinite recursion when `workspace_members` policies query `workspace_members`, RLS policies call narrowly granted `SECURITY DEFINER` helpers with `SET search_path = ''`, schema-qualified table/function references, explicit `auth.uid()` validation, and no dynamic SQL. Revoke default `PUBLIC` execution and grant only the required roles:
- `is_active_member(ws_id uuid)` → `EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = ws_id AND user_id = auth.uid() AND status = 'active')`
- `has_workspace_role(ws_id uuid, allowed_roles text[])` → `EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = ws_id AND user_id = auth.uid() AND status = 'active' AND role = ANY(allowed_roles))`

| Table | `SELECT` | `INSERT` | `UPDATE` | `DELETE` |
|---|---|---|---|---|
| `workspaces` | `is_active_member(id)` | RPC only (`create_workspace_with_owner`) | `has_workspace_role(id, '{owner,admin}')` | RPC only (guarded) |
| `workspace_members` | `is_active_member(workspace_id)` | RPC only (`accept_workspace_invite`) | RPC only (role/transfer/remove) | Denied (preserve history) |
| `workspace_invites` | `has_workspace_role(workspace_id, '{owner,admin}')` | `has_workspace_role(workspace_id, '{owner,admin}')` | `has_workspace_role(workspace_id, '{owner,admin}')` (revoke) | Denied |
| `tasks` / `logistics_items` | `is_active_member(workspace_id)` | `has_workspace_role(workspace_id, '{owner,admin,member}')` | `has_workspace_role(workspace_id, '{owner,admin,member}')` | `has_workspace_role(workspace_id, '{owner,admin,member}')` |
| `expenses` / `expense_splits` | `is_active_member(workspace_id)` | RPC only (`record_expense_with_splits`) | RPC only (before lock) | Denied (use void RPC) |
| `settlements` | `is_active_member(workspace_id)` | RPC only (`submit_settlement`) | RPC only (`confirm`/`reject`/`cancel`) | Denied |
| `payment_methods` | Own rows OR active counterparty in shared workspace | Own `user_id = auth.uid()` | Own `user_id = auth.uid()` | Own `user_id = auth.uid()` |

## 4. Role Escalation Prevention
- `profiles.app_role` is excluded from user-writable RLS `UPDATE` policies (protected via column-level privilege or trigger).
- `workspace_members.role` can only be mutated by `owner` via a dedicated RPC that rejects self-demotion without transfer and rejects assigning `owner` directly.
