# ADR-009: Kanban Ordering

**Status:** Accepted

## Context
Kanban cards and columns must maintain stable ordering across devices, concurrent moves, and offline mutations without `O(N)` rewrites.

## Decision
Use **lexicographic fractional indexing** (base-62 `text COLLATE "C"`) with deterministic tie-breaking `ORDER BY position COLLATE "C" ASC, id ASC`, plus transactional server rebalancing when string length exceeds 32 characters.

## Alternatives Considered
1. Integer `position` (`1, 2, 3...`).
2. IEEE-754 floating-point `position`.

## Rationale
Integer positions cause `O(N)` row updates and high conflict rates; floats lose precision after ~52 bisections. Lexicographic ranks allow `O(1)` offline/online moves and handle concurrent same-gap inserts gracefully via `(position, id)` tie-breaking.

## Consequences
- Pure rank utility (`src/features/boards/domain/rank.ts`) must be shared/tested for edge cases (prepend, append, insert-between, equal-rank fallback).

## Risks
- Unbounded string growth on pathological repeated inserts in one spot (mitigated by server rebalance threshold).

## Validation Requirements
- Unit tests for rank generation and integration tests for concurrent card moves.
