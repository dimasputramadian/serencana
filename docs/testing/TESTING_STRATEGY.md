# Serencana — Testing Strategy

Version 1.0 · Phase 00 Planning Baseline

## 1. Testing Layers & Tooling

| Layer | Tooling | Scope & Responsibilities |
|---|---|---|
| **Static Analysis** | TypeScript (`tsc --noEmit`), ESLint | Strict type safety, no `any` leaks, server-only import boundaries |
| **Unit & Property** | Vitest (+ `fast-check` for invariants) | Integer IDR split allocations, remainder ties, balance formula, greedy matching, lexicographic rank, state machines, Zod schemas, backoff |
| **Component** | Vitest + React Testing Library | Form validation, split preview math, keyboard DnD move menu, 7-state sync indicator, reduced-motion & error states |
| **Integration & RLS** | Vitest + Local Supabase / Test DB | Real PostgreSQL constraints, composite tenant FKs, RLS policies, transactional RPCs, idempotency, Storage signed URL access |
| **E2E, Offline & Realtime** | Playwright | Multi-account collaboration (2+ authorized, 1 unauthorized), offline reload, outbox flush, conflict dialog, responsive viewports, `axe-core` |
| **Performance** | Lighthouse / Playwright Web Vitals | Bundle size checks, LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1, realtime p95 ≤ 2s |

## 2. Multi-User & Security Isolation Standard
Every RLS, RPC, and E2E collaboration suite must test with synthetic fixtures representing at least:
1. **User A (Owner / Member):** Authorized workspace creator/actor.
2. **User B (Member / Counterparty):** Authorized collaborator & settlement recipient/sender.
3. **User C (Viewer):** Read-only workspace member (must fail all task/expense/logistics writes, except settling own historical debt if applicable).
4. **User D (Non-Member / Removed Member / Anonymous):** Must be denied all reads, writes, RPCs, Storage signed URLs, and Realtime subscriptions.

## 3. High-Value Financial & Sync Test Vectors
- `Rp1 / 3` → `[1, 0, 0]` (or `[1, 0, 0]` with stable order; sum = `1`).
- `Rp100.000 / 3` → `[33334, 33333, 33333]`.
- Weighted shares with ties (e.g. weights `[1, 1, 2]` on `Rp10.001`).
- Payer excluded from split (`Rp160.000` paid by Azan, split among 4 other members).
- Exact split mismatch (`SUM != total`), zero/negative amount, duplicate participant ID, cross-workspace `task_id`.
- Retry-after-commit: same `(actor_id, operation_id)` + same `payload_hash` returns canonical result; different `payload_hash` fails with `ERR_IDEMPOTENCY_MISMATCH`.
- Concurrent settlement confirm: two simultaneous `confirm_settlement` calls result in one `confirmed` and one idempotent/rejected response without double-counting.
- Offline reload: create task + expense offline → close tab → reopen → verify `Pending` state → reconnect → verify server commit & `Synced`.

## 4. Test Data & Integrity Rules
- Use synthetic test accounts and fixtures only; never commit real credentials or personal financial data.
- Never disable RLS or mock away database constraints to pass an integration test.
- Never report tests as passing without running the actual repository scripts after the final edit.
