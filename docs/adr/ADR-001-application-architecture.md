# ADR-001: Application Architecture (Modular Monolith)

**Status:** Accepted

## Context
Serencana combines collaborative groupware, Kanban, logistics, shared expenses, settlement, and offline-first PWA capabilities for small groups. Over-engineering with microservices or separate backend runtimes would slow delivery and complicate atomic transactions.

## Decision
Adopt a **feature-based modular monolith** using Next.js App Router, TypeScript, and Supabase (PostgreSQL, Auth, Realtime, Storage), deployed on Vercel.

## Alternatives Considered
1. Separate Node.js/NestJS API + Next.js frontend.
2. Microservices with Redis and message queues.

## Rationale
PostgreSQL transactional RPCs + Supabase RLS + Next.js Server Actions/RSC provide strong ACID guarantees, low operational overhead, and a single TypeScript codebase. Pure domain logic remains isolated in `src/features/*/domain/` for unit testing.

## Consequences
- Single deployment unit on Vercel; database logic versioned in `supabase/migrations/`.
- Clear module boundaries must be enforced by code review and lint rules.

## Risks
- Tight coupling if feature folders import each other's internals indiscriminately.

## Validation Requirements
- Verify clean separation of server-only secrets (`server-only`), pure domain modules, and client components in Phase 01 CI.
