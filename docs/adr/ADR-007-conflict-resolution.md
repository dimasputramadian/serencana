# ADR-007: Conflict Resolution

**Status:** Accepted

## Context
Concurrent offline edits across devices can collide on tasks, Kanban positions, deletes, or financial records.

## Decision
Reject unconditional last-write-wins (LWW). Use `base_version` optimistic concurrency:
- Independent creates: preserve both (UUID).
- Non-overlapping task fields against verified common base: safe merge; same-field conflicts: user Conflict Dialog.
- Delete vs edit: server tombstone wins; show recoverable local copy.
- Financial records: reject stale writes and require online user review.

## Alternatives Considered
1. Unconditional server-wins LWW for all entities.
2. Full CRDTs (Yjs/Automerge) for all MVP tables.

## Rationale
Blind LWW silently drops user edits and is dangerous for financial data. Full CRDTs add significant complexity unnecessary for structured Kanban/expense rows (reserved for P2 `NOTE-03`).

## Consequences
- UI requires a Conflict Dialog comparing local vs server state.

## Risks
- Users encountering frequent conflicts if realtime catch-up is delayed.

## Validation Requirements
- Integration and E2E tests for concurrent task edit, delete-vs-edit, and stale financial write rejection.
