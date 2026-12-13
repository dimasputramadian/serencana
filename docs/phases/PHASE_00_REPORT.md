# Serencana — Phase 00 Report: Product Planning & System Architecture

**Tanggal:** 13 Desember 2026  
**Fase:** Phase 00 — Product Planning & Architecture  
**Status:** Selesai — Menunggu Review & Persetujuan untuk Phase 01

---

## 1. Ringkasan Eksekutif (Executive Summary)

Fase 00 telah diselesaikan untuk merancang fondasi arsitektur, model data, keamanan multi-tenant, mesin finansial, strategi offline-first, dan rencana implementasi **Serencana** (*Banyak kepala. Satu rencana.*) tanpa menulis kode produksi atau membuat migrasi database terlebih dahulu.

Seluruh spesifikasi inti dari `PRD.md`, `DESIGN_SYSTEM.md`, `DEVELOPMENT_ROADMAP.md`, dan `AGENTS.md` telah ditinjau dan dipetakan ke dalam arsitektur **modular monolith** berbasis Next.js App Router, TypeScript, dan Supabase (PostgreSQL + RLS + Realtime + Private Storage). Lima pembeda utama produk—workspace modular, keterhubungan tugas–logistik–pengeluaran, penyelesaian utang (*smart settlement*) berbasis integer IDR, kolaborasi *offline-first* dengan IndexedDB/Dexie + *outbox* idempoten, serta pembaruan *realtime*—telah dirancang dengan batas keamanan dan integritas data yang ketat.

Tidak ditemukan *blocker* teknis untuk memulai **Phase 01 (Project Foundation)**. Beberapa keputusan kebijakan pra-produksi (seperti durasi retensi data legal/UU PDP, batas kuota penyimpanan, serta konfirmasi aturan kunci edit finansial konservatif pada MVP) telah dicatat secara eksplisit sebagai *proposed/pending* agar divalidasi sebelum fase terkait diimplementasikan.

---

## 2. Documents Reviewed

1. [AGENTS.md](file:///F:/Projects/serencana/AGENTS.md)
2. [PRD.md](file:///F:/Projects/serencana/PRD.md)
3. [DESIGN_SYSTEM.md](file:///F:/Projects/serencana/DESIGN_SYSTEM.md)
4. [DEVELOPMENT_ROADMAP.md](file:///F:/Projects/serencana/DEVELOPMENT_ROADMAP.md)

Workspace inspection confirmed `F:\Projects\serencana` currently contains only those four specification documents (no existing `package.json`, `src/`, `supabase/`, or `.git/` repository).

---

## 3. Files Created or Modified

All deliverables were created under `docs/` without modifying existing specification files:

- **Product:** [USER_JOURNEYS.md](file:///F:/Projects/serencana/docs/product/USER_JOURNEYS.md), [PERMISSION_MATRIX.md](file:///F:/Projects/serencana/docs/product/PERMISSION_MATRIX.md), [BUSINESS_RULES.md](file:///F:/Projects/serencana/docs/product/BUSINESS_RULES.md), [REQUIREMENTS_TRACEABILITY.md](file:///F:/Projects/serencana/docs/product/REQUIREMENTS_TRACEABILITY.md)
- **Database:** [ERD.md](file:///F:/Projects/serencana/docs/database/ERD.md), [DATA_DICTIONARY.md](file:///F:/Projects/serencana/docs/database/DATA_DICTIONARY.md), [DATABASE_CONVENTIONS.md](file:///F:/Projects/serencana/docs/database/DATABASE_CONVENTIONS.md)
- **Architecture:** [SYSTEM_ARCHITECTURE.md](file:///F:/Projects/serencana/docs/architecture/SYSTEM_ARCHITECTURE.md), [PROJECT_STRUCTURE.md](file:///F:/Projects/serencana/docs/architecture/PROJECT_STRUCTURE.md), [MULTI_TENANT_ARCHITECTURE.md](file:///F:/Projects/serencana/docs/architecture/MULTI_TENANT_ARCHITECTURE.md), [OFFLINE_SYNC_ARCHITECTURE.md](file:///F:/Projects/serencana/docs/architecture/OFFLINE_SYNC_ARCHITECTURE.md), [REALTIME_ARCHITECTURE.md](file:///F:/Projects/serencana/docs/architecture/REALTIME_ARCHITECTURE.md), [FINANCIAL_ENGINE.md](file:///F:/Projects/serencana/docs/architecture/FINANCIAL_ENGINE.md), [SECURITY_ARCHITECTURE.md](file:///F:/Projects/serencana/docs/architecture/SECURITY_ARCHITECTURE.md), [KANBAN_ARCHITECTURE.md](file:///F:/Projects/serencana/docs/architecture/KANBAN_ARCHITECTURE.md)
- **ADRs:** `docs/adr/ADR-001` through `docs/adr/ADR-015`
- **Testing:** [TESTING_STRATEGY.md](file:///F:/Projects/serencana/docs/testing/TESTING_STRATEGY.md), [ACCEPTANCE_SCENARIOS.md](file:///F:/Projects/serencana/docs/testing/ACCEPTANCE_SCENARIOS.md)
- **Phases:** [PHASE_00_REPORT.md](file:///F:/Projects/serencana/docs/phases/PHASE_00_REPORT.md), [PHASE_01_IMPLEMENTATION_PLAN.md](file:///F:/Projects/serencana/docs/phases/PHASE_01_IMPLEMENTATION_PLAN.md)

---

## 4. Architecture Overview

- **Modular Monolith:** Next.js App Router (Vercel) + Supabase (PostgreSQL, Auth, Realtime, Private Storage). No microservices, Redis, or extra backend frameworks.
- **State Separation:** Dexie.js (IndexedDB) owns offline domain snapshots + durable outbox; TanStack Query owns online server fetch cache; Zustand owns ephemeral UI-only state.
- **Mutation Strategy:** Multi-table invariants and financial/membership operations run in transactional PostgreSQL RPCs; form secrets/signed URLs run in Server Actions/Route Handlers; standard reads use RLS-protected Supabase queries.

---

## 5. Key Technical Decisions

1. **Non-Recursive Multi-Tenant RLS:** `SECURITY DEFINER` helpers (`is_active_member`, `has_workspace_role`) with fixed `search_path` + composite tenant foreign keys `UNIQUE (workspace_id, id)`.
2. **Lexicographic Kanban Ordering:** Base-62 `position COLLATE "C"` with deterministic `(position, id)` tie-breaking and transactional server rebalancing.
3. **Integer IDR Engine:** `bigint` Rupiah, `BigInt` intermediate math for weighted splits, deterministic `+1` IDR remainder, and `UNIQUE (actor_id, operation_id)` idempotency.
4. **Offline-First with Outbox:** Account-scoped IndexedDB (`serencana_v1_<user_hash>`), `BroadcastChannel`/`navigator.locks` single-tab sync leader, dependency-ordered flush, and explicit conflict UI (no blind LWW on finance).
5. **Privacy-First PWA:** Service Worker caches only versioned static assets/shell; private data never enters shared Cache Storage.

---

## 6. Database Design Summary

- Evaluated the 33-table conceptual baseline up to 3NF with documented, justified denormalizations (`tasks.workspace_id`, `expense_splits.workspace_id`, `workspaces.financial_locked_at`, explicit nullable parent FKs on `attachments`).
- Produced physical schema specifications for the foundation and workspace membership domain (`profiles`, `user_preferences`, `workspaces`, `workspace_members`, `workspace_invites`, `workspace_modules`), enforcing single active owner via partial unique index and preserving historical membership (`status = 'removed' | 'left'`).

---

## 7. Financial Integrity Strategy

- Canonical formula: `Net Balance = Paid - Owed + Confirmed Settlements Sent - Confirmed Settlements Received` (`SUM == 0`).
- Linked task/logistics expenses have one canonical `expenses` row to prevent double counting.
- Conservative MVP edit lock (`workspaces.financial_locked_at`) blocks destructive edits to prior expenses once a settlement is submitted.
- Online-only, recipient-only settlement confirmation with `submitted` exposure reservations and greedy debt simplification (explicitly documenting its non-global-optimality).

---

## 8. Offline Synchronization Strategy

- Single IndexedDB transaction updates local overlay + inserts durable `outbox` record (`operation_id`, `payload_hash`, `base_version`, `depends_on`).
- Reconnect runs session/membership check → dependency-ordered RPC flush → server idempotency check → local reconciliation → TanStack Query refresh.
- Truthful 7-state sync UX (`Synced`, `Pending`, `Syncing`, `Conflict`, `Failed`, `Rejected`, `Offline`) and foreground/manual sync fallback (not assuming Background Sync API).

---

## 9. Security & Privacy Strategy

- Platform `admin`/`super_admin` roles have zero implicit access to private workspace content or financial records.
- Private Supabase Storage bucket with membership-checked short-lived signed URLs.
- Hashed invite tokens (`token_hash`), rate-limited room codes, strict OAuth redirect allowlist, redacted structured logs, and account-scoped IndexedDB purge on logout/account switch/revocation.

---

## 10. Requirement Conflicts & Resolutions

1. **Viewer Financial Obligations vs Read-Only Rule:** `PRD.md` Section 5 states `Viewer cannot perform writes`, whereas a former `member` demoted to `viewer` may still have an unresolved historical balance. **Recommended Resolution:** Keep `viewer` read-only for tasks/logistics/new expenses, but allow `viewer` to submit/confirm settlements strictly for their own historical `sender_id`/`recipient_id` obligations.
2. **Module Disabling vs Financial Integrity:** `PRD.md` Section 4 states disabling a module is non-destructive, while `finance` cannot be disabled with unresolved balances. **Recommended Resolution:** Enforce server guard blocking `finance` disablement when any `balance != 0` or `pending`/`submitted` settlement exists; for other modules, hide creation UI while preserving historical read access.

---

## 11. Risks & Mitigations

- **Browser Storage Eviction / iOS Safari Limits:** Mitigated via `navigator.storage.persisted()`, truthful sync indicators, and graceful online-only fallback.
- **Conservative Financial Edit Lock Friction:** Mitigated by allowing settlement cancellation before confirmation in MVP and scheduling audited adjustments for P1 (`SET-07`).
- **RLS Recursion / Cross-Tenant Bugs:** Mitigated via `SECURITY DEFINER` helpers, composite tenant FKs, and mandatory multi-user integration tests.

---

## 12. Pending Decisions (Before Affected Phases / Production)

- Exact legal data retention period & UU PDP compliance review (ADR-013, before Phase 10/14).
- Confirm MVP conservative financial edit lock vs P1 adjustment timing (ADR-005, before Phase 08).
- Free-tier workspace/member/storage quotas and Supabase/Vercel backup tier verification (before Phase 10/14).
- Brand/trademark & domain availability clearance for `serencana`.

---

## 13. Phase 00 Acceptance Checklist

- [x] Mandatory documents (`AGENTS.md`, `PRD.md`, `DESIGN_SYSTEM.md`, `DEVELOPMENT_ROADMAP.md`) reviewed in full.
- [x] Workspace inspected; Phase 00 boundary strictly respected (no Next.js init, no package installs, no SQL migrations, no feature code).
- [x] Product scope, traceability, user journeys, permission matrix, and business rules documented.
- [x] System, multi-tenant, offline-sync, realtime, financial, security, and Kanban architectures documented.
- [x] Conceptual/logical ERD and physical foundation schema documented.
- [x] 15 ADRs (`ADR-001`–`ADR-015`) created with alternatives, risks, and pending markers.
- [x] Testing strategy, acceptance scenarios, and Phase 01 implementation plan documented.

---

## 14. Phase 01 Implementation Plan

See [PHASE_01_IMPLEMENTATION_PLAN.md](file:///F:/Projects/serencana/docs/phases/PHASE_01_IMPLEMENTATION_PLAN.md).

---

## 15. Readiness Verdict

**READY FOR REVIEW** (and **READY FOR PHASE 01** upon explicit user approval).
