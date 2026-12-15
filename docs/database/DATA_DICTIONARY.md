# Serencana — Data Dictionary (Foundation & Domain Overview)

Version 1.0 · Phase 00 Planning Baseline

## 1. Detailed Physical Schema: Identity & Workspace Foundation (Phases 02–03)

### 1.1 `profiles`
1:1 extension of `auth.users`. Created idempotently via auth trigger or onboarding RPC.

| Column | Type | Null | Default | Constraints / Notes |
|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | — | PK, FK → `auth.users(id)` ON DELETE RESTRICT (anonymize on account deletion) |
| `email` | `text` | NOT NULL | — | Synced from `auth.users`, lowercase normalized |
| `full_name` | `text` | NOT NULL | `''` | Display name, max 120 chars |
| `avatar_path` | `text` | NULL | `NULL` | Private Storage object path (`<auth.uid()>/<uuid>.<jpg\|png\|webp>`); never an external or OAuth URL |
| `app_role` | `text` | NOT NULL | `'user'` | `CHECK (app_role IN ('user', 'admin', 'super_admin'))`; client UPDATE blocked |
| `status` | `text` | NOT NULL | `'active'` | `CHECK (status IN ('active', 'suspended', 'deleted'))` |
| `deleted_at` | `timestamptz` | NULL | `NULL` | Soft-delete/anonymization timestamp |
| `version` | `integer` | NOT NULL | `1` | Optimistic concurrency version |
| `created_at` | `timestamptz` | NOT NULL | `now()` | UTC |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | UTC, trigger-maintained |

**Indexes:** `UNIQUE (lower(email))` where `deleted_at IS NULL`.

### 1.2 `user_preferences`
1:1 personal UI/locale/timezone preferences.

| Column | Type | Null | Default | Constraints / Notes |
|---|---|---|---|---|
| `user_id` | `uuid` | NOT NULL | — | PK, FK → `profiles(id)` ON DELETE CASCADE |
| `locale` | `text` | NOT NULL | `'id'` | `CHECK (locale IN ('id', 'en'))` |
| `theme` | `text` | NOT NULL | `'system'` | `CHECK (theme IN ('light', 'dark', 'system'))` |
| `timezone` | `text` | NOT NULL | `'Asia/Jakarta'` | IANA timezone string |
| `sidebar_collapsed` | `boolean` | NOT NULL | `false` | Desktop preference |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | UTC |

### 1.3 `workspaces`
Independent tenant container.

| Column | Type | Null | Default | Constraints / Notes |
|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK |
| `name` | `text` | NOT NULL | — | `CHECK (char_length(trim(name)) BETWEEN 1 AND 100)` |
| `description` | `text` | NULL | `NULL` | Max 500 chars |
| `template_key` | `text` | NOT NULL | `'general'` | `general`, `hiking`, `kepanitiaan`, `travel`, `shared_living`, `custom` |
| `icon` | `text` | NOT NULL | `'compass'` | Icon identifier |
| `cover_path` | `text` | NULL | `NULL` | Optional workspace cover storage path |
| `currency` | `text` | NOT NULL | `'IDR'` | `CHECK (currency = 'IDR')` for MVP |
| `timezone` | `text` | NOT NULL | `'Asia/Jakarta'` | Workspace display timezone |
| `owner_id` | `uuid` | NOT NULL | — | FK → `profiles(id)` ON DELETE RESTRICT |
| `financial_locked_at` | `timestamptz` | NULL | `NULL` | Set on first settlement submission |
| `archived_at` | `timestamptz` | NULL | `NULL` | Non-null when archived |
| `deleted_at` | `timestamptz` | NULL | `NULL` | Soft delete timestamp (with zero-balance guard) |
| `version` | `integer` | NOT NULL | `1` | Optimistic concurrency version |
| `created_at` | `timestamptz` | NOT NULL | `now()` | UTC |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | UTC |

**Indexes:** `INDEX (owner_id)`, `INDEX (archived_at) WHERE deleted_at IS NULL`.

### 1.4 `workspace_members`
Join entity between `workspaces` and `profiles`. Retains historical membership (`removed`, `left`) for accounting integrity.

| Column | Type | Null | Default | Constraints / Notes |
|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK |
| `workspace_id` | `uuid` | NOT NULL | — | FK → `workspaces(id)` ON DELETE RESTRICT |
| `user_id` | `uuid` | NOT NULL | — | FK → `profiles(id)` ON DELETE RESTRICT |
| `role` | `text` | NOT NULL | `'member'` | `CHECK (role IN ('owner', 'admin', 'member', 'viewer'))` |
| `status` | `text` | NOT NULL | `'active'` | `CHECK (status IN ('active', 'removed', 'left'))` |
| `invited_by` | `uuid` | NULL | `NULL` | FK → `profiles(id)` |
| `joined_at` | `timestamptz` | NOT NULL | `now()` | UTC |
| `left_or_removed_at` | `timestamptz` | NULL | `NULL` | Set on `removed` or `left` |
| `version` | `integer` | NOT NULL | `1` | Optimistic concurrency |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | UTC |

**Constraints & Indexes:**
- `UNIQUE (workspace_id, user_id)` — prevents duplicate membership; rejoin reactivates existing row via RPC.
- `UNIQUE (workspace_id, id)` — composite target for tenant-safe FKs in child tables.
- Partial unique index: `CREATE UNIQUE INDEX uq_workspace_single_owner ON workspace_members (workspace_id) WHERE role = 'owner' AND status = 'active';`
- `INDEX (user_id, status)` — fast lookup for user's active workspaces and RLS helper.

### 1.5 `workspace_invites`
Hashed invitation tokens and rate-limited room codes.

| Column | Type | Null | Default | Constraints / Notes |
|---|---|---|---|---|
| `id` | `uuid` | NOT NULL | `gen_random_uuid()` | PK |
| `workspace_id` | `uuid` | NOT NULL | — | FK → `workspaces(id)` ON DELETE CASCADE |
| `token_hash` | `text` | NOT NULL | — | SHA-256 hex of high-entropy random token |
| `room_code_hash` | `text` | NULL | `NULL` | Optional short code hash (rate-limited) |
| `role` | `text` | NOT NULL | `'member'` | `CHECK (role IN ('member', 'viewer'))` — never `owner` or `admin` |
| `max_uses` | `integer` | NULL | `NULL` | `CHECK (max_uses IS NULL OR max_uses > 0)` |
| `use_count` | `integer` | NOT NULL | `0` | `CHECK (use_count >= 0)` |
| `expires_at` | `timestamptz` | NOT NULL | — | Mandatory expiration |
| `revoked_at` | `timestamptz` | NULL | `NULL` | Revocation timestamp |
| `created_by` | `uuid` | NOT NULL | — | FK → `profiles(id)` |
| `created_at` | `timestamptz` | NOT NULL | `now()` | UTC |

**Indexes:** `UNIQUE (token_hash)`, `UNIQUE (room_code_hash) WHERE room_code_hash IS NOT NULL AND revoked_at IS NULL`, `INDEX (workspace_id, expires_at)`.

### 1.6 `workspace_modules`
Per-workspace module enablement.

| Column | Type | Null | Default | Constraints / Notes |
|---|---|---|---|---|
| `workspace_id` | `uuid` | NOT NULL | — | PK part 1, FK → `workspaces(id)` ON DELETE CASCADE |
| `module_key` | `text` | NOT NULL | — | PK part 2, `CHECK (module_key IN ('board','logistics','finance','budget','calendar','notes','files'))` |
| `is_enabled` | `boolean` | NOT NULL | `true` | Controlled by `owner` |
| `updated_at` | `timestamptz` | NOT NULL | `now()` | UTC |

---

## 2. Summary of Remaining Conceptual Tables (33-Table Baseline)

| Domain | Tables | Key Relationships & Notes |
|---|---|---|
| **Boards & Tasks** | `boards`, `board_columns`, `tasks`, `task_assignees`, `task_checklist_items`, `task_comments`, `labels`, `task_labels` | Composite tenant FKs `(workspace_id, ...)` throughout; `board_columns.is_completed` boolean; `tasks.position` lexicographic rank; `tasks.version` for conflict detection. |
| **Logistics** | `logistics_items` | `workspace_id`, optional `task_id`, `pic_member_id`, `quantity`, `unit`, `status` (`pending`/`in_progress`/`ready`), `estimated_cost_idr bigint`, `version`. |
| **Finance** | `expense_categories`, `expenses`, `expense_splits`, `settlements`, `payment_methods` | All amounts `bigint` IDR > 0; `expenses` links optional `task_id` & `logistics_item_id`; `expense_splits` has `UNIQUE (expense_id, member_id)`; `settlements` has `sender_id != recipient_id`, status `pending`/`submitted`/`confirmed`/`rejected`/`cancelled`. |
| **Productivity** | `budgets`, `budget_categories`, `calendar_events`, `notes`, `attachments` | `attachments` uses explicit nullable parent FKs (`task_id`, `expense_id`, `settlement_id`, `note_id`) with `num_nonnulls(...) = 1`. |
| **Comm & System** | `announcements`, `notifications`, `activity_logs`, `sync_operations` | `activity_logs` append-only; `sync_operations` enforces `UNIQUE (actor_id, operation_id)` with `payload_hash` and `result_jsonb`. |
| **Admin & Push** | `feedback`, `analytics_events`, `push_subscriptions`, `notification_preferences` | `analytics_events` stores anonymized metadata only (no amounts or private text). |
