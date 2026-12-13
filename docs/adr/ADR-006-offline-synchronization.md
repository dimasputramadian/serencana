# ADR-006: Offline Synchronization

**Status:** Accepted

## Context
Outdoor and student groups often work with intermittent or absent connectivity. Local writes must survive reloads without duplicating expenses or faking sync status.

## Decision
Use **account-scoped IndexedDB (Dexie.js)** storing confirmed snapshots + local overlay + durable mutation outbox, paired with client-generated UUIDs, `(actor_id, operation_id)` server idempotency, dependency-ordered flush, and `BroadcastChannel`/`navigator.locks` single-tab leader election.

## Alternatives Considered
1. In-memory queue or `localStorage`.
2. Relying solely on Background Sync API.

## Rationale
`localStorage` is synchronous, size-limited, and non-transactional. Background Sync lacks universal browser support (e.g., iOS Safari). IndexedDB + foreground/reconnect flush works reliably across target browsers.

## Consequences
- Account switch/logout must lock old-account local access immediately, inspect all unacknowledged outbox states, and offer sync, account-scoped recovery, or explicit export/discard. Purge only after acknowledgement or explicit discard. Revoked workspace snapshots are purged; rejected local drafts require a separate recovery decision.
- UI must display truthful 7-state sync status.

## Risks
- Browser storage eviction or quota exhaustion on low-storage devices.

## Validation Requirements
- Offline reload E2E tests, retry-after-commit idempotency tests, and two-tab leader tests.
