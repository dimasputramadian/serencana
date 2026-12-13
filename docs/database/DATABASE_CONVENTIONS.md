# Serencana — Database Conventions

Version 1.0 · Phase 00 Planning Baseline

## 1. Naming & Types
- **Tables & Columns:** `snake_case`, plural table names (`workspace_members`, `expense_splits`).
- **Primary Keys:** `id uuid DEFAULT gen_random_uuid() PRIMARY KEY`.
- **Timestamps:** `timestamptz` stored in **UTC** (`now()`). Display conversion happens in the presentation layer using `user_preferences.timezone` or `workspaces.timezone`.
- **Monetary Columns:** `bigint` storing integer IDR (`amount_idr`, `estimated_cost_idr`). Never `numeric`, `real`, or `double precision` for money.
- **Versions:** `version integer NOT NULL DEFAULT 1` on mutable domain entities (`tasks`, `logistics_items`, `expenses`, `notes`, `workspaces`) for optimistic concurrency control.

## 2. Referential Integrity & Delete Behavior
- **Financial & Audit Preservation:** Never use `ON DELETE CASCADE` from `workspaces` or `profiles` to `workspace_members`, `expenses`, `expense_splits`, `settlements`, or `activity_logs`. Use `ON DELETE RESTRICT` and soft-delete/archive/anonymize workflows.
- **Composite Tenant Foreign Keys:** Parent tables expose `UNIQUE (workspace_id, id)` so child tables reference `FOREIGN KEY (workspace_id, parent_id)`—making cross-tenant linking physically impossible at the database layer.

## 3. Migrations & Ordering
- **Location:** `supabase/migrations/YYYYMMDDHHMMSS_phaseXX_description.sql`.
- **Incremental:** Only create tables required for the active phase. Never create all 33 tables in Phase 01.
- **Rollback Notes:** Every migration PR/phase report includes rollback/recovery notes.

## 4. Row-Level Security (RLS) & RPC Conventions
- Enable `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` on every exposed table in the `public` schema; deny by default.
- Avoid recursive RLS policies on `workspace_members` by using `SECURITY DEFINER` helper functions (`is_workspace_member(ws_id uuid)`, `has_workspace_role(ws_id uuid, roles text[])`) with:
  - `SET search_path = ''` and schema-qualified references to every table and function
  - Explicit `auth.uid()` check
  - `STABLE` volatility where appropriate
  - `REVOKE ALL ON FUNCTION ... FROM PUBLIC; GRANT EXECUTE TO authenticated;`
- Multi-table mutations (creating workspace + owner, accepting invite, recording expense + splits + idempotency, submitting/confirming settlement) must execute inside transactional PostgreSQL RPCs, never via multi-step client inserts.
