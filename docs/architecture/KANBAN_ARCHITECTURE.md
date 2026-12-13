# Serencana — Kanban Architecture

Version 1.0 · Phase 00 Planning Baseline

## 1. Functional & Interaction Design
- **Multi-Board & Custom Columns:** Workspaces support multiple `boards`, each with ordered `board_columns`. Completion is governed by `board_columns.is_completed` (boolean), never by column title string matching.
- **Non-Empty Column Deletion:** Deleting a column with active tasks requires an atomic move-all-cards-to-column or archive-cards choice.
- **Task Capabilities:** Multiple `task_assignees`, `priority` (`low`, `medium`, `high`, `urgent`), `labels`, `start_date`/`due_date`, `task_checklist_items` with progress counter, threaded `task_comments` with validated `@member` mentions, private `attachments`, `estimated_cost_idr`, and linked `logistics_items` / `expenses`.
- **Accessibility & Touch:** Built with `@dnd-kit/core` + `@dnd-kit/sortable` supporting pointer, touch (with activation constraint to avoid scroll hijack), keyboard sensor (`Space`/`Enter` + arrow keys), and an explicit `Pindahkan ke…` ("Move to…") action menu on every card so dragging is never required.

## 2. Persistent Ordering Strategy Evaluation

| Strategy | Pros | Cons | Verdict |
|---|---|---|---|
| **Integer Positions (`1, 2, 3...`)** | Simple | Moving 1 card requires `O(N)` row updates; high contention offline & concurrently | Rejected |
| **Float / Fractional (`1000.0, 1500.0`)** | `O(1)` move | IEEE-754 precision exhaustion after ~52 bisections; rounding drift | Rejected |
| **Lexicographic Fractional Indexing (e.g., `a0`, `a0V`, base-62 strings)** | `O(1)` single-row update; arbitrary precision; works offline without server coordination | String length grows on repeated same-spot inserts; ties possible if two offline users insert at exact same gap | **Selected** |

### Selected Strategy: Lexicographic Fractional Indexing + Deterministic Tie-Breaking
- `tasks.position` and `board_columns.position` store base-62 lexicographic rank strings (`text COLLATE "C"`).
- **Deterministic Tie-Breaking:** Queries always order by `(position COLLATE "C" ASC, id ASC)`. Even if two offline users concurrently insert between `"a0"` and `"a1"` and generate `"a0V"`, both rows remain valid and deterministically ordered without a unique constraint crash.
- **Transactional Rebalancing:** If a `position` string exceeds 32 characters (e.g., heavy repeated bisection), a server-side RPC rebalances that column's tasks cleanly in a single transaction.
- **Offline Moves:** Moving a card offline computes the new lexicographic rank locally, writes to `entities_overlay` + `outbox`, and includes `base_version` for server validation on reconnect.
