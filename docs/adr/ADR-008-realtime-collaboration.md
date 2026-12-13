# ADR-008: Realtime Collaboration

**Status:** Accepted

## Context
Workspace members need live updates for tasks, logistics, expenses, comments, and membership changes without manual reloads.

## Decision
Use **Supabase Realtime** (`postgres_changes` for P0 data, `presence` for P1, `broadcast` for P2) scoped strictly to the active workspace channel, treating events as **invalidation/reconciliation signals** paired with reconnect catch-up.

## Alternatives Considered
1. Custom WebSocket server (Socket.io / PartyKit).
2. Polling every N seconds.

## Rationale
Supabase Realtime respects PostgreSQL RLS and avoids extra backend infrastructure. Treating events as signals prevents missed/out-of-order messages or dirty-outbox overwrites.

## Consequences
- Client must unsubscribe on workspace exit, logout, or membership revocation, and run catch-up on reconnect.

## Risks
- Realtime connection drops on mobile networks (mitigated by catch-up query on `SUBSCRIBED`).

## Validation Requirements
- Multi-context Playwright test verifying p95 propagation ≤ 2s and no dirty local overwrite.
