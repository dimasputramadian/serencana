# Serencana — Realtime Collaboration Architecture

Version 1.0 · Phase 00 Planning Baseline

## 1. Transport & Channel Topology
Serencana uses **Supabase Realtime** directly (no separate WebSocket backend). Subscriptions are strictly scoped to the active authorized workspace—no global workspace-wide subscriptions for all workspaces a user belongs to.

- **Workspace Channel (`workspace:<workspace_id>`):**
  - **Postgres Changes (Private/RLS-filtered):** Tasks, board columns, checklist items, comments, logistics items, expenses, settlements, and `workspace_members` changes.
  - **Presence (P1):** Online member indicators inside the active workspace.
  - **Broadcast (P2):** Ephemeral typing/editing indicators.
- **Personal Notification Channel (`user:<user_id>`):**
  - **Postgres Changes:** `notifications` inserts scoped to `recipient_id = auth.uid()`.

## 2. Core Principle: Invalidation Signal, Not Authoritative Truth
Realtime events are treated as **invalidation and reconciliation signals**, never as guaranteed exactly-once ordered state streams:
1. **Deduplication:** Track `(table, record_id, version)` or `event_uuid`. Ignore events where `incoming.version <= local_confirmed.version`.
2. **Dirty Local Protection:** If `entities_overlay` / `outbox` has pending local mutations for `record_id`, do **not** overwrite the UI with the incoming realtime payload; instead update `entities_confirmed` and trigger conflict check if versions diverge.
3. **Reconnect Catch-Up:** On `SUBSCRIBED` after a `CHANNEL_ERROR`, `TIMED_OUT`, or offline reconnect, execute a versioned catch-up query (`updated_at >= last_synced_at - 5s`) to recover any missed events.

## 3. Lifecycle & Authorization
- **Subscribe:** Only after confirming user session and active workspace membership.
- **Unsubscribe:** Immediately on workspace navigation exit, logout, or if a `workspace_members` realtime event marks the current user `removed` (which also triggers local cache purge).
- **Performance Target:** p95 end-to-end propagation ≤ 2 seconds on a normal test network (measured in Phase 06/10).
