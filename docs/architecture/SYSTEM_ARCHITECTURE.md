# Serencana — System Architecture

Version 1.0 · Phase 00 Planning Baseline

## 1. Architectural Style: Modular Monolith
Serencana uses a **modular monolith** deployed on Vercel (Next.js App Router) backed by Supabase (PostgreSQL, Auth, Realtime, Storage). There are no microservices, Redis, message brokers, or separate backend frameworks. Domain logic is organized into cohesive feature modules (`src/features/*`) with pure TypeScript domain engines decoupled from UI and transport.

```mermaid
flowchart LR
    Client["Next.js Client + PWA Shell\n(React, Dexie IndexedDB, TanStack Query, Zustand)"]
    NextServer["Next.js App Router\n(Server Components, Server Actions, Route Handlers)"]
    Supabase["Supabase Platform\n(Auth, PostgreSQL + RLS + RPC, Realtime, Private Storage)"]

    Client -- "HTTPS / Auth Cookie" --> NextServer
    Client -- "Authenticated REST / RPC / WSS" --> Supabase
    NextServer -- "SSR Data Fetch / Admin Ops" --> Supabase
```

## 2. Client–Server Responsibilities
- **Server Components (RSC):** Initial route protection, metadata, non-sensitive shell rendering, and initial server-side data hydration when online. Never import client-only IndexedDB/Dexie or `window` APIs.
- **Client Components (`'use client'`):** Interactive Kanban (`dnd-kit`), forms (`React Hook Form` + `Zod`), IndexedDB local projection & outbox, TanStack Query hooks, Realtime subscriptions, and theme/locale controls.
- **Boundary Rule:** Offline-capable workspace views render from local IndexedDB projection when offline or during background refresh, reconciling with server snapshots when online.

## 3. API & Mutation Architecture
1. **PostgreSQL Transactional RPCs (`supabase.rpc(...)`):** Primary mutation path for multi-table invariants, idempotency, and locking:
   - `create_workspace_with_owner`
   - `accept_workspace_invite`
   - `transfer_workspace_ownership`
   - `record_expense_with_splits`
   - `submit_settlement` / `confirm_settlement` / `reject_settlement`
2. **Next.js Server Actions:** Form-driven mutations that require server-side secret access, rate limiting, invite token hashing, or revalidation (e.g., auth flows, invite creation, signed URL generation).
3. **Next.js Route Handlers (`/api/*`):** OAuth callback (`/auth/callback`), health check (`/api/health`), Web Push/Cron endpoints (P1), and signed upload/download negotiation where needed.
4. **Direct Supabase Client Queries (RLS-protected):** Standard `SELECT` queries for authorized workspace reads and simple single-row updates where RLS + version checks suffice.

## 4. State Management & Data Fetching
- **IndexedDB (Dexie.js):** Authoritative local persistence for downloaded workspace snapshots and the durable mutation outbox.
- **TanStack Query:** Online query cache, background refetching, and targeted invalidation triggered by Realtime events or sync completion.
- **Zustand:** Strictly ephemeral UI state (active modal, filter bar, drag state, sidebar collapsed state). Never duplicates server or IndexedDB domain entities.

## 5. Auth, Error Handling & Observability
- **Auth Lifecycle:** Supabase Auth SSR (`@supabase/ssr`) with HTTP-only cookies refreshed in Next.js middleware (`proxy.ts` / `middleware.ts`). First login requires connectivity; offline unlock reads only previously authenticated local account metadata.
- **Error Handling:** Typed domain error codes (`CONFLICT_VERSION`, `ERR_FORBIDDEN`, `ERR_FINANCIAL_LOCKED`, `ERR_IDEMPOTENCY_MISMATCH`) mapped to localized Indonesian/English UI feedback. Error boundaries catch unexpected render failures without exposing stack traces or secrets.
- **Structured Logging:** JSON-formatted server logs with `request_id`, `actor_id` (UUID), `workspace_id`, and `action`. Never log tokens, passwords, payment details, or raw receipt URLs.
- **Environment & Deployment:** Validated at startup via Zod (`src/lib/env.ts`), separating `NEXT_PUBLIC_*` from server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`). Deployed on Vercel with preview/staging/production separation.
