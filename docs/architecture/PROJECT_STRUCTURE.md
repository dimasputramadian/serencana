# Serencana — Project Structure

Version 1.0 · Phase 00 Planning Baseline

Serencana follows a **feature-based modular monolith** layout without excessive repository-pattern boilerplate. Pure domain logic (money allocation, balance calculation, greedy matching, rank generation, conflict detection) lives in pure TypeScript modules testable without React or Supabase.

```text
serencana/
├── docs/                           # Architecture, ERD, product, testing & phase docs
├── public/                         # Static assets, manifest.webmanifest, sw.js (Phase 06+)
├── supabase/
│   ├── migrations/                 # Ordered incremental SQL migrations
│   └── seed.sql                    # Optional local dev synthetic seed
├── tests/
│   ├── unit/                       # Vitest pure domain & utility tests
│   ├── integration/                # Supabase RLS, RPC, and DB constraint tests
│   └── e2e/                        # Playwright multi-user, offline & responsive tests
├── src/
│   ├── app/                        # Next.js App Router routes & layouts
│   │   ├── (public)/               # /, /features, /privacy, /terms, /login, /register, /join/[token]
│   │   ├── (personal)/             # /dashboard, /workspaces, /my-tasks, /my-finances, /inbox, /settings
│   │   ├── w/[workspaceId]/        # Workspace shell & modules (/boards/[boardId], /logistics, /finance/*, /members, /activity, /settings)
│   │   ├── admin/                  # P1 Platform Admin (/admin/*)
│   │   ├── auth/callback/          # OAuth & email callback route handler
│   │   └── api/health/             # Health check route handler
│   ├── components/
│   │   ├── ui/                     # shadcn/ui & Radix primitives
│   │   ├── layout/                 # App shell, sidebar, bottom nav, theme/locale switchers
│   │   └── feedback/               # Empty states, skeletons, error boundaries, sync indicator
│   ├── features/
│   │   ├── auth/                   # Login, register, OAuth, profile, preferences
│   │   ├── workspaces/             # Workspace CRUD, templates, modules, invites, members
│   │   ├── boards/                 # Boards, columns, DnD, ordering
│   │   ├── tasks/                  # Task detail, assignees, checklists, comments, attachments
│   │   ├── logistics/              # Logistics CRUD, status, progress, expense bridge
│   │   ├── finance/                # Expenses, split engine, categories, receipts
│   │   ├── settlements/            # Net balances, greedy matching, payment methods, confirm/reject
│   │   ├── sync/                   # Outbox processor, leader lock, conflict UI, catch-up
│   │   ├── realtime/               # Workspace channel manager & query invalidation
│   │   ├── activity/               # Activity feed & notifications
│   │   └── admin/                  # P1 admin views
│   ├── lib/
│   │   ├── supabase/               # browser.ts, server.ts, admin.ts (server-only!), middleware.ts
│   │   ├── db/                     # Dexie schema, account-scoped store manager, migrations
│   │   ├── validation/             # Shared Zod schemas & IDR/UUID validators
│   │   ├── i18n/                   # ID / EN dictionaries & locale formatters
│   │   └── env.ts                  # Zod-validated environment variables
│   ├── stores/                     # Ephemeral Zustand UI stores only
│   └── types/                      # Shared domain & generated Supabase database types
├── .env.example                    # Placeholder env vars only
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── vitest.config.ts / playwright.config.ts
```

## Boundary Rules
1. `src/lib/supabase/admin.ts` (uses `SUPABASE_SERVICE_ROLE_KEY`) must import `'server-only'` and may **never** be imported by Client Components or browser bundles.
2. Pure domain engines (`src/features/finance/domain/*`, `src/features/settlements/domain/*`, `src/features/boards/domain/*`) must have zero imports from `react`, `next/*`, or `@supabase/*`.
3. `src/features/*` may import from `src/components/ui` and `src/lib/*`, but cross-feature imports must be explicit and acyclic (e.g., `settlements` reads `finance` types/formulas).
