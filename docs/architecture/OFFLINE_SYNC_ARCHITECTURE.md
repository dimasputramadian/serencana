# Serencana — Offline-First & Synchronization Architecture

Version 1.0 · Phase 00 Planning Baseline

## 1. Core Components
1. **Service Worker & App Shell:** Caches versioned static JS/CSS/fonts and offline shell fallback. **Never** caches authenticated HTML, Supabase REST/RPC responses, auth tokens, payment details, or signed attachment URLs.
2. **Account-Scoped IndexedDB (Dexie.js):** Phase 01 database name is `serencana_v1_<canonical_user_uuid>`; reject malformed IDs so distinct accounts cannot collide after sanitization. Stores:
   - `workspaces_snapshot`: workspace metadata, members, modules, sync cursor (`last_synced_at`).
   - `entities_confirmed`: last server-acknowledged rows (`tasks`, `board_columns`, `logistics_items`, `expenses`, `expense_splits`, `settlements`).
   - `entities_overlay`: local optimistic state merged over confirmed snapshot for UI rendering.
   - `outbox`: durable ordered mutation queue.
3. **Sync Leader Election:** Uses `BroadcastChannel` + `navigator.locks` (with localStorage heartbeat fallback) so only one open browser tab flushes the outbox at a time.

## 2. Outbox Record Schema
Each queued mutation in IndexedDB `outbox` contains:
- `operation_id` (`uuid`, client-generated idempotency key)
- `user_id`, `workspace_id`
- `entity_type` (`task`, `checklist_item`, `logistics_item`, `expense`)
- `entity_id` (`uuid`, client-generated on create)
- `action` (`create`, `update`, `move`, `delete`)
- `payload` (JSON) & `payload_hash` (SHA-256)
- `base_version` (`integer | null`)
- `depends_on` (`operation_id[]` — e.g., updating a task created offline)
- `status`: `'pending' | 'syncing' | 'conflict' | 'failed' | 'rejected'`
- `attempt_count`, `next_retry_at`, `last_error`, `created_at`

## 3. Complete Mutation Lifecycle
```text
User Action
  → Local Zod Validation
  → Single Dexie Transaction: update entities_overlay + insert outbox ('pending')
  → UI renders immediately with Pending indicator
  → [When Online & Sync Leader]:
      Verify active Supabase session & membership
      → Submit in dependency order to Server RPC with (operation_id, payload_hash, base_version)
      → Server checks Auth + RLS + Version + Idempotency (UNIQUE actor_id, operation_id)
      → Server commits domain write + sync_operations + activity_log atomically
      → Client receives canonical server row + new version
      → Single Dexie Transaction: update entities_confirmed, clear/rebase overlay, delete outbox entry
      → Reconcile TanStack Query cache
      → Realtime propagates invalidation to other workspace members
```

## 4. Sync States (UI Truthfulness)
- **Synced (`Tersinkron`):** `outbox` empty and last catch-up succeeded.
- **Pending (`N perubahan belum disinkronkan`):** `outbox` has `pending` items.
- **Syncing (`Menyinkronkan…`):** Sync leader actively flushing outbox.
- **Conflict (`Perlu ditinjau`):** Server returned `CONFLICT_VERSION` or delete-vs-edit mismatch.
- **Failed (`Gagal sinkron`):** Transient network/5xx exhausted retries; manual retry available.
- **Rejected:** Authorization/validation failure (e.g., member removed); requires user acknowledgement or cache purge.
- **Offline (`Offline`):** `navigator.onLine === false` or reachability probe failed.

## 5. Critical Edge-Case Matrix (12 Scenarios)

| # | Scenario | Architectural Handling |
|---|---|---|
| 1 | **Two users edit same task offline** | Non-overlapping fields merged only if verified against common `base_version`; same-field edits trigger Conflict Dialog comparing local vs server values. |
| 2 | **Two users move same Kanban card** | Server validates destination column and fractional/lexicographic rank; if `base_version` is stale, server either applies deterministic tie-break or returns conflict for user review. |
| 3 | **Server commit succeeds, response lost** | Client retries with same `operation_id` and `payload_hash`. Server finds existing `sync_operations` row and returns canonical saved result without duplicate write. |
| 4 | **User retries same expense operation** | Same `operation_id` deduplicated by `UNIQUE (actor_id, operation_id)`. Reusing `operation_id` with a *different* `payload_hash` is rejected (`ERR_IDEMPOTENCY_MISMATCH`). |
| 5 | **Member removed while offline** | On reconnect, server returns `403 ERR_FORBIDDEN`. Sync pauses, marks item `rejected`, warns user, and purges inaccessible workspace data from IndexedDB. |
| 6 | **Task deleted while edited offline** | Server tombstone wins visibility; client shows recoverable local copy in Conflict Dialog so user can copy text or recreate, never silently resurrecting deleted row. |
| 7 | **User closes app before sync** | Outbox is persisted in IndexedDB (not memory). On next app launch, sync leader resumes `pending` items automatically. |
| 8 | **User switches accounts on same device** | Databases are keyed per `user_id`. Logout/account switch first locks access to the old account's local data, then checks all unacknowledged outbox statuses. If any exist, the UI offers **Sync now** (if online), **Keep local data for recovery** (inaccessible to the next account), or **Export and explicitly discard**. Purge only after server acknowledgement or explicit discard. Session revocation does not silently erase unsent work. Phase 02 implements this lifecycle. |
| 9 | **Browser storage unavailable or evicted** | Detect `navigator.storage.persisted()` and quota errors; gracefully degrade to online-only mode with clear banner, never faking offline persistence. |
| 10 | **User tries to confirm settlement offline** | Blocked in UI and enforced by online-only guard; clear message explains settlement confirmation requires internet connectivity. |
| 11 | **Realtime messages missed while offline** | On reconnect, client runs versioned catch-up query (`updated_at > last_synced_at` or full snapshot refresh) before or after outbox flush. |
| 12 | **Operation references pending offline op** | `depends_on` topological sort ensures parent `create` (e.g., task) commits before child `update`/checklist/expense; if parent fails/rejects, dependents pause. |

## 6. Retry Policy & Browser Limitations
- **Backoff:** Bounded exponential backoff (`1s, 2s, 4s, 8s, 16s, 32s` + jitter) for network/5xx errors. Immediately pause (no retry loop) on `401`, `403`, `409 Conflict`, or `422 Validation`.
- **Browser Limitations:** Background Sync API (`SyncManager`) is not universally supported (e.g., Safari/iOS). Serencana treats Background Sync strictly as optional progressive enhancement; foreground reconnect + app-launch + manual "Sinkronkan sekarang" button are the guaranteed paths.
