# Serencana — Functional & Non-Functional Requirements Traceability

Version 1.0 · Phase 00 Planning Baseline

> **Status Phase 02 (15 Desember 2026):** `AUTH-01`–`AUTH-06` dan ekspor identitas `AUTH-07` diimplementasikan serta diuji pada proyek Supabase development. Login/logout, onboarding, profil, konfirmasi email, recovery, kontinuitas undangan, Google OAuth, RLS, role escalation, dan Storage privat lulus; delivery email dan consent Google juga dikonfirmasi manual. Penghapusan akun ditunda oleh ADR-013 ke Phase 10; `AUTH-08` tetap fase berikutnya. Lihat `docs/phases/PHASE_02_FREEZE.md`; tabel di bawah menunjukkan target, bukan bukti penerimaan penuh.

## 1. Functional Requirements Traceability Matrix

| Req ID | Description | Priority | Target Phase | Primary Architecture / Module | Verification Method |
|---|---|---|---|---|---|
| `AUTH-01` | Email register, verify, login, logout | P0 | Phase 02 | `src/features/auth`, Supabase Auth | Integration + E2E |
| `AUTH-02` | Google OAuth and safe callback | P0 | Phase 02 | `src/app/auth/callback` | Integration + E2E |
| `AUTH-03` | Password reset & session expiry | P0 | Phase 02 | `src/features/auth` | E2E |
| `AUTH-04` | Profile name/avatar & preferences | P0 | Phase 02 | `profiles`, `user_preferences` | Unit + Integration |
| `AUTH-05` | Onboarding & invite continuation | P0 | Phase 02/03 | `auth/callback`, `join/[token]` | E2E |
| `AUTH-06` | ID/EN UI & light/dark/system theme | P0 | Phase 01/02 | `next-intl`/i18n, CSS tokens | Component + E2E |
| `AUTH-07` | Account export/deletion guards | P0 | Phase 02/10 | Server RPC, retention policy | Integration + Security |
| `AUTH-08` | Session/device management | P1 | Phase 11/12 | `auth` | Integration |
| `DASH-01`..`05` | Personal dashboard, My Tasks, deadlines, totals, sync state | P0 | Phase 03/05/06 | `src/app/(personal)/dashboard` | Component + E2E |
| `DASH-06`..`07` | Favorites, global search, command palette | P1/P2 | Phase 11/15 | `src/features/search` | Component |
| `WS-01`..`06` | Workspace CRUD, templates, modules, invites, members, transfer | P0 | Phase 03 | `src/features/workspaces`, RPCs | Integration + RLS + E2E |
| `WS-07` | Duplicate/export workspace | P1 | Phase 11 | `src/features/workspaces` | Integration |
| `TASK-01`..`10` | Boards, columns, tasks, DnD, assignees, checklists, comments, attachments, linked expenses | P0 | Phase 04/05 | `src/features/boards`, `tasks` | Unit + RLS + E2E |
| `TASK-11`..`12` | List/calendar views, undo, timeline, dependencies | P1/P2 | Phase 11/15 | `src/features/boards` | Component + E2E |
| `LOG-01`..`05` | Logistics CRUD, PIC, status, progress, cost, task link, expense draft | P0 | Phase 07 | `src/features/logistics` | Unit + Integration + E2E |
| `LOG-06` | Logistics templates & rental return | P1 | Phase 11 | `src/features/logistics` | Integration |
| `EXP-01`..`08` | Integer IDR expenses, 4 split modes, linked items, receipts, edit/void lock, offline create | P0 | Phase 08 | `src/features/finance`, RPCs | Property + Unit + Integration + E2E |
| `EXP-09`..`10` | % splits, multi-payer, export, recurring, OCR | P1/P2 | Phase 11/15 | `src/features/finance` | Unit + Integration |
| `SET-01`..`06` | Net balances, greedy graph, payment details, partial/full, proof, recipient confirm | P0 | Phase 09 | `src/features/settlements`, RPCs | Property + Integration + E2E |
| `SET-07` | Audited adjustment/reversal workflow | P1 | Phase 11 | `src/features/settlements` | Integration |
| `FR-08` | Workspace & category budgets, alerts | P1 | Phase 11 | `src/features/budget` | Unit + Integration |
| `COM-01`, `FILE-01`, `ACT-01`, `NOT-01` | Comments/mentions, private files, activity logs, in-app notifications | P0 | Phase 05 | `tasks`, `storage`, `activity`, `notifications` | RLS + Security + E2E |
| `COM-02`, `CAL-01/02`, `NOTE-01/02`, `FILE-02`, `NOT-02`, `ADMIN` | Announcements, calendar, notes, file browser, Web Push, Admin UI | P1 | Phase 11/12 | Respective P1 feature modules | Integration + E2E |
| `RT-P0` | Realtime tasks, logistics, expenses, comments, membership | P0 | Phase 06 | `src/features/realtime` | Multi-context E2E |
| `OFF-P0` | IndexedDB snapshots, outbox, sync states, conflict UX, PWA shell | P0 | Phase 06/08/10 | `src/lib/db`, `src/features/sync` | Unit + E2E (offline) |

---

## 2. Module Dependency Graph

```mermaid
flowchart TD
    AUTH[Phase 02: Auth & Profiles] --> WS[Phase 03: Workspaces & Members]
    WS --> KANBAN[Phase 04: Kanban Core]
    KANBAN --> COLLAB[Phase 05: Task Collaboration]
    COLLAB --> RTOFF[Phase 06: Realtime & Offline Engine]
    RTOFF --> LOG[Phase 07: Logistics]
    RTOFF --> FIN[Phase 08: Finance & Split Engine]
    LOG --> FIN
    KANBAN --> FIN
    FIN --> SET[Phase 09: Settlement]
    SET --> HARDEN[Phase 10: MVP Hardening & Beta]
    HARDEN --> P1[Phase 11-12: Budget, Calendar, Notes, Push, Admin]
    P1 --> POLISH[Phase 13-14: Polish & Prod Release]
```

## 3. Non-Functional Requirements Traceability

| Category | Target | Architectural Control | Verification |
|---|---|---|---|
| Performance | LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1 | Server Components, lazy-loaded charts/editors, static landing preview, font optimization | Lighthouse / Web Vitals in Phase 10 & 13 |
| Realtime | p95 ≤ 2s propagation | Scoped Supabase Postgres Changes / Broadcast + targeted query invalidation | Multi-context Playwright benchmark |
| Accessibility | WCAG 2.2 AA | Radix/shadcn primitives, keyboard DnD + move menu, 44px touch targets, reduced motion | axe-core + manual keyboard/SR audit |
| Responsive | 320px–1920px, no page overflow | Mobile-first Tailwind, contained board horizontal scroll, bottom nav on mobile | Playwright viewport matrix |
| Reliability | 0 duplicate expenses, sum(balance)=0 | Server-side idempotency, transactional RPCs, integer IDR, durable IndexedDB outbox | Property tests + chaos/retry tests |
| Security | 0 critical/high auth/finance defects | RLS on all tables, composite tenant FKs, private Storage signed URLs, no service role in client | Multi-user RLS & IDOR test suite |
