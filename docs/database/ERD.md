# Serencana — Entity Relationship Diagram (ERD)

Version 1.0 · Phase 00 Conceptual & Logical ERD

> **Note:** The 33-table baseline from `PRD.md` Section 11 is conceptual. Tables will be introduced incrementally across Phases 02–12. No SQL migrations are created in Phase 00.

## 1. Identity & Workspace Foundation ERD

```mermaid
erDiagram
    auth_users ||--|| profiles : "1:1"
    profiles ||--|| user_preferences : "1:1"
    profiles ||--o{ workspace_members : "1:N"
    workspaces ||--o{ workspace_members : "1:N"
    workspaces ||--o{ workspace_invites : "1:N"
    workspaces ||--o{ workspace_modules : "1:N"
    workspace_members ||--o{ workspace_invites : "creates"
```

## 2. Project Management & Logistics ERD

```mermaid
erDiagram
    workspaces ||--o{ boards : "1:N"
    boards ||--o{ board_columns : "1:N"
    board_columns ||--o{ tasks : "1:N"
    tasks ||--o{ task_assignees : "1:N"
    workspace_members ||--o{ task_assignees : "1:N"
    tasks ||--o{ task_checklist_items : "1:N"
    tasks ||--o{ task_comments : "1:N"
    task_comments ||--o{ task_comments : "parent_id"
    workspaces ||--o{ labels : "1:N"
    tasks ||--o{ task_labels : "1:N"
    labels ||--o{ task_labels : "1:N"
    workspaces ||--o{ logistics_items : "1:N"
    tasks ||--o{ logistics_items : "optional link"
    workspace_members ||--o{ logistics_items : "PIC"
```

## 3. Financial & Settlement ERD

```mermaid
erDiagram
    workspaces ||--o{ expense_categories : "1:N"
    workspaces ||--o{ expenses : "1:N"
    workspace_members ||--o{ expenses : "payer"
    tasks ||--o{ expenses : "optional link"
    logistics_items ||--o{ expenses : "optional link"
    expense_categories ||--o{ expenses : "categorizes"
    expenses ||--o{ expense_splits : "1:N"
    workspace_members ||--o{ expense_splits : "participant"
    workspaces ||--o{ settlements : "1:N"
    workspace_members ||--o{ settlements : "sender"
    workspace_members ||--o{ settlements : "recipient"
    profiles ||--o{ payment_methods : "1:N"
```

## 4. Productivity, Communication & System ERD

```mermaid
erDiagram
    workspaces ||--o{ budgets : "1:N"
    budgets ||--o{ budget_categories : "1:N"
    workspaces ||--o{ calendar_events : "1:N"
    workspaces ||--o{ notes : "1:N"
    workspaces ||--o{ attachments : "1:N"
    workspaces ||--o{ announcements : "1:N"
    workspaces ||--o{ notifications : "1:N"
    workspaces ||--o{ activity_logs : "1:N"
    profiles ||--o{ sync_operations : "1:N"
    profiles ||--o{ push_subscriptions : "1:N"
    profiles ||--|| notification_preferences : "1:1"
    profiles ||--o{ feedback : "1:N"
    profiles ||--o{ analytics_events : "0..N"
```

## 5. Normalization Evaluation (3NF)

The schema targets **Third Normal Form (3NF)**:
- Every non-key attribute depends solely on the primary key (no partial or transitive dependencies).
- Composite tenant keys (`UNIQUE (workspace_id, id)`) allow child tables to enforce same-workspace referential integrity at the PostgreSQL FK level without duplicating mutable parent attributes.

### Intentional Denormalizations (Justified)
1. **`tasks.workspace_id` and `tasks.board_id`:** Although `board_column_id` transitively determines `board_id` and `workspace_id`, storing `workspace_id` directly on `tasks` enables fast RLS checks (`is_workspace_member(workspace_id)`) without multi-hop joins and supports composite tenant FKs (`FOREIGN KEY (workspace_id, board_column_id)`).
2. **`expense_splits.workspace_id`:** Stored directly for composite FK enforcement `(workspace_id, member_id)` and O(1) RLS evaluation.
3. **`workspaces.financial_locked_at` (or derived lock flag):** Tracking when the first settlement submission occurred avoids scanning `settlements` on every expense edit check; updated atomically inside the settlement submission RPC.
4. **`attachments` explicit parent columns:** Instead of an unconstrained polymorphic `(entity_type, entity_id)`, `attachments` uses nullable typed FKs (`task_id`, `expense_id`, `settlement_id`, `note_id`) with a `CHECK (num_nonnulls(...) = 1)` constraint to preserve true referential integrity.
