# Serencana — Phase 01 Implementation Plan (Project Foundation)

Version 1.0 · Prepared in Phase 00; executed locally in Phase 01. See `PHASE_01_REPORT.md` for actual scope and verification.

## 1. Objective
Establish the clean, type-safe, accessible, and testable foundation for Serencana without implementing later-phase product modules or creating all 33 database tables.

## 2. Dependency Baseline (Do Not Install Until Phase 01 Approved)

### 2.1 Phase 01 Required Dependencies
- **Core Framework:** `next` (App Router, TypeScript), `react`, `react-dom`
- **Styling & UI Primitives:** `tailwindcss`, `@tailwindcss/postcss` (or v4/v3 pinned compatible baseline), `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`, `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-slot`, `@radix-ui/react-tooltip`
- **Validation & Env:** `zod`, `server-only`
- **Supabase Boundaries:** `@supabase/supabase-js`, `@supabase/ssr`
- **Local Persistence & State:** `dexie`, `@tanstack/react-query`, `zustand`
- **Dev & Testing:** `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `eslint`, `eslint-config-next`, `vitest`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `@playwright/test`, `@axe-core/playwright`

### 2.2 Deferred to Later Phases (Do NOT Install in Phase 01)
- `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` → **Phase 04** (Kanban)
- `react-hook-form`, `@hookform/resolvers` → **Phase 02/03** (Forms)
- `fast-check` → **Phase 08** (Financial property testing)
- `recharts` → **Phase 11** (Budget/Admin charts, lazy-loaded)
- `@tiptap/*` → **Phase 11** (Shared notes, lazy-loaded)
- `web-push` → **Phase 12** (Web Push/VAPID)

## 3. Step-by-Step Phase 01 Execution Plan
1. **Initialize Next.js & TypeScript:**
   - Initialize Next.js App Router with `src/` directory, TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint, and `@/*` path alias.
   - Preserve existing root docs (`PRD.md`, `DESIGN_SYSTEM.md`, `DEVELOPMENT_ROADMAP.md`, `AGENTS.md`, `docs/`).
2. **Design Tokens & Theme Foundation:**
   - Configure Tailwind CSS + CSS custom properties in `src/app/globals.css` matching `DESIGN_SYSTEM.md` (Midnight dark & Daylight light tokens).
   - Configure `Fraunces`, `DM Sans`, and `IBM Plex Mono` via `next/font/google` with fallback stacks and `display: 'swap'`.
   - Implement deterministic theme (`light` / `dark` / `system`) and locale (`id` / `en`) foundation with zero hydration mismatch.
3. **Feature Folder Structure & Shared UI Primitives:**
   - Create `src/features/*` skeletons, `src/components/ui/*` (Button, Input, Dialog, Badge/StatusChip, Skeleton), `src/components/feedback/*` (EmptyState, ErrorBoundary, SyncStatusBadge).
   - Build `/` (static Warm Dark Editorial landing baseline with explicit demo preview) and `/api/health` (`200 OK` JSON).
4. **Environment Validation & Supabase Client Boundaries:**
   - Create `.env.example` with placeholder keys (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`).
   - Implement `src/lib/env.ts` using Zod (separating public client env from server-only env).
   - Implement `src/lib/supabase/browser.ts`, `src/lib/supabase/server.ts`, and `src/lib/supabase/admin.ts` (with `import 'server-only'`).
5. **IndexedDB & PWA Foundation:**
   - Create `src/lib/db/dexie.ts` defining the versioned account-scoped Dexie schema (`serencana_v1_<user_hash>`) and sync interface contracts (`OutboxOperation`, `SyncStatus`). Do **not** fake active sync in UI.
   - Add `public/manifest.webmanifest` and minimal versioned static-asset-only `public/sw.js` shell strategy (excluding all API/auth/private routes).
6. **Testing & CI Baseline:**
   - Configure `vitest.config.ts` and `playwright.config.ts` with sample unit test (e.g., env/IDR formatter) and Playwright smoke test (`/`, `/api/health`, theme/locale toggle, zero console/hydration errors).
   - Add `.github/workflows/ci.yml` running `lint`, `typecheck`, `test:unit`, and `build`.
   - Create `README.md` with local setup, env placeholders, scripts, and architecture links.

## 4. Phase 01 Acceptance Criteria
- [x] `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, and Playwright smoke test pass locally. Clean `npm ci` remains a CI check.
- [ ] `/` and `/api/health` render cleanly; theme (`light`/`dark`/`system`) and locale (`id`/`en`) switch deterministically without hydration warnings.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` and `src/lib/supabase/admin.ts` are verified absent from client build chunks.
- [ ] IndexedDB schema initializes cleanly in browser without claiming active sync.
- [ ] Zero database tables created in Phase 01 (deferred to Phase 02+).
