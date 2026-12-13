# ADR-014: Testing Strategy

**Status:** Accepted

## Context
Financial integrity, multi-tenant RLS, realtime sync, and offline resilience cannot be verified by unit tests or UI mocks alone.

## Decision
Adopt a **multi-layer testing pyramid**:
1. **Unit & Property Tests (Vitest):** Pure financial split/balance/greedy algorithms, rank generation, Zod schemas, backoff.
2. **Integration & Security Tests (Vitest + real Supabase/PostgreSQL):** RLS policies, composite FKs, transactional RPCs, idempotency, storage permissions with 2+ authorized users + 1 unauthorized/viewer/removed user.
3. **Component Tests (Testing Library):** Form validation, split preview, keyboard DnD fallback, sync status UI.
4. **E2E & Offline/Realtime Tests (Playwright):** Multi-context realtime, offline reload, conflict dialog, responsive viewports (`320px`–`1920px`), `axe-core` accessibility.

## Alternatives Considered
1. Mocking Supabase client in all tests.

## Rationale
Mocking Supabase hides RLS bugs, SQL constraint failures, and race conditions in transactional RPCs.

## Consequences
- CI requires local Supabase CLI or dedicated test Supabase project for integration/E2E suites.

## Risks
- Slower CI if E2E tests are not partitioned cleanly.

## Validation Requirements
- Never report tests as passing without executing actual repo scripts after final edits.
