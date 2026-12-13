# ADR-011: State Management

**Status:** Accepted

## Context
Mixing server cache, offline IndexedDB data, and UI state in a single global store causes synchronization bugs, stale data, and unnecessary re-renders.

## Decision
Enforce strict separation of state ownership:
1. **Dexie.js (IndexedDB):** Offline-capable domain snapshots, local overlay, and outbox.
2. **TanStack Query:** Online server fetch cache, loading/error states, and targeted invalidation.
3. **Zustand:** Ephemeral UI-only state (modals, active filters, sidebar collapsed state, drag state).

## Alternatives Considered
1. Storing all server and offline entities in Redux/Zustand.
2. Using TanStack Query persist plugin alone without a structured outbox.

## Rationale
TanStack Query's persist plugin does not provide transactional multi-entity outbox dependency ordering or account-scoped purge guarantees. Separating Dexie, TanStack Query, and Zustand keeps each layer simple and predictable.

## Consequences
- Hooks in `src/features/*` compose TanStack Query (online) with Dexie live queries (`useLiveQuery`) for offline-capable modules.

## Risks
- Temporary divergence if a mutation updates TanStack Query without updating Dexie (mitigated by making Dexie the single local projection for offline-enabled modules).

## Validation Requirements
- Component and E2E tests verifying UI reflects pending outbox immediately and reconciles after server commit.
