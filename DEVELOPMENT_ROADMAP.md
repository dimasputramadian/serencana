# Serencana — Development Roadmap

Version 1.0 · 13 December 2026

This document sequences `PRD.md`. Design rules are in `DESIGN_SYSTEM.md`. Completion requires evidence, not just a generated checklist. No phases have been implemented by these planning documents.

## 1. Working method

Work in small reviewable phases. Before changing code, inspect repo, package manager, current branch and existing migrations; read project docs; identify dependencies and acceptance tests. Do not run destructive resets, overwrite unrelated work, expose secrets, or push/merge/deploy without user authorization. Use a separate phase branch if the repository already exists. For a new repo, initialize after explicit approval and choose a compatible pinned stack. Commit coherent changes, keep lockfile and `.env.example` placeholders only. Prefer small migrations with rollback/recovery notes, not one giant database script.

At each phase: plan → implement scoped changes → add tests → run actual checks → inspect diff → report files, migration/env/manual steps, results and remaining risks → user review/freeze. Mark features complete only when acceptance criteria are verified. Never claim external Supabase or Vercel actions happened without evidence.

## 2. Milestones

| Milestone | Phases | Gate |
|---|---|---|
| V0.1 Groupware Core | 0–5 | Two independent accounts collaborate in a private workspace |
| V0.2 Financial Collaboration | 6–9 | Realtime/offline core, logistics, valid expense and settlement workflows |
| V1.0 Offline-capable MVP | 10 | Security, conflict, PWA, UAT, staging and controlled beta release |
| V1.1 Productivity | 11–12 | Budget, calendar, notes, push, admin operations |
| V1.x Production polish | 13–14 | Performance, visual polish, release evidence |
| V2.x Advanced | 15 | Validated premium features only |

## 3. Phase-by-phase implementation

### Phase 00 — Product planning and architecture
**Status:** planning baseline approved for Phase 01; pre-production decisions remain open.

Deliverables: PRD, design system, roadmap, AGENTS.md; detailed ERD/data dictionary; ADRs for tenancy, finance locking, offline sync, attachment ownership, timezone, privacy/retention; acceptance scenarios and brand review. Confirm IDR-only scope, role matrix, limits, external payment model, name/domain/trademark risks. No production code required yet.

Gate: approved scope, explicit MVP exclusions, physical schema for next phase, no unresolved architectural blocker for foundation.

### Phase 01 — Project foundation
**Status:** implemented, reviewed and frozen as `v0.1.0` on 13 December 2026. English localization and the language switcher were explicitly deferred to Phase 02 (see `docs/phases/PHASE_01_FREEZE.md`).
Initialize Next.js App Router with TypeScript, Tailwind, shared UI primitives, theme/locale design tokens, feature folders, env validation, Supabase client boundaries, lint/typecheck, Vitest and Playwright setup. Establish versioned IndexedDB schema and sync interface early (no false claims of working sync). Define PWA shell strategy and cache safety. Add CI baseline and README setup instructions.

Gate: clean install/build, health/landing renders, theme and locale deterministic, test harness works, no secret in client bundle. Do not create all 33 tables.

### Phase 02 — Authentication and profile

**Status (15 December 2026):** implementation complete, frozen, and released as `v0.2.0` on the feature branch. Development migrations were applied by the project owner; real RLS/Storage, login, onboarding, profile, logout, email confirmation, recovery, invite continuation, Google OAuth, and manual email/Google sign-off were verified. Account deletion is deferred to Phase 10 under ADR-013; multi-tab/session-expiry and CI/Node 24 verification remain non-blocking follow-ups. Deployment was not performed. Phase 03 has not started. See `docs/phases/PHASE_02_FREEZE.md`.
Migration for profiles/preferences, protected routes, email verification/reset, Google OAuth callback, onboarding, avatar storage, safe redirects, account settings. Implement server role guards and account-scoped local storage lifecycle. Design account export/deletion guards; production privacy policy before release.

Gate: real login/logout/reset and OAuth test where credentials available, role escalation denied, invalid callback handled, no data retained across account switch. Report external provider setup if not tested.

### Phase 03 — Workspace and membership
**Status (19 December 2026)** — [v0.3.0 code freeze](docs/phases/PHASE_03_FREEZE.md). Local automated checks passed. Development fixture cleanup, manual acceptance and external authentication sign-off remain open.

Migrations for workspaces/members/invites/modules, constraints and RLS. Atomic create owner, invitation accept, secure token/code, role management, owner transfer, archive/leave/removal guards. Personal dashboard/workspace switcher. Template only enables released modules. Prepare future finance guards; enforce fully in phase 8/9.

Gate: two users join, third/nonmember denied at database/API level, viewer read-only, expired/revoked invite rejected, no ownerless/duplicate membership, cross-tenant IDs rejected.

### Phase 04 — Kanban core
**Status** — [Phase 04 implementation and local verification](docs/phases/PHASE_04_REPORT.md) on `feature/phase-04-kanban`. Manual development SQL application, hosted multi-session verification and UAT remain open. Phase 05 has not started.

Boards, columns, tasks, assignees, labels; migrations/indexes; custom stages/completion metadata, CRUD, keyboard/touch drag and drop, stable rank/order, task detail and filters. Version fields and write interfaces compatible with future offline queue. No complex timeline/dependencies yet.

Gate: create/reorder/move across columns and boards as supported; no cross-workspace assignment, duplicate ranks handled, nonempty column deletion guarded; responsive and keyboard tests.

### Phase 05 — Task collaboration
**Development baseline** — Task checklists, assigned subtasks, threaded replies, mentions, activity, notifications and private task files. Hosted Storage and role tests remain pending manual SQL application.

Checklist, threaded comments, mentions, attachment metadata/private storage, append-only activity, in-app notifications. Validate parent and membership, sanitize content, upload type/size, own comment edits. Build My Tasks and recent activity.

Gate: two accounts collaborate on task/checklist/comment, unauthorized upload/read denied, notification not duplicated, activity actor verified, XSS test. V0.1 internal release only.

### Phase 06 — Realtime and offline foundation
Implement authorized channels, reconnect catch-up, Dexie workspace download, local snapshot/overlay, persistent outbox, UUID/idempotency, version validation, retry/backoff, leader coordination, sync indicator/conflict resolver, service worker shell and manifest. Enable offline task create/edit/move/checklist and verify logout/revocation cache handling. Update prior task mutation paths without bypassing RLS.

Gate: two browser contexts receive authorized updates; download then offline reload; local writes survive closing/reopening; reconnect sync; simulate server commit with lost response; no duplicate; conflicting edits and delete/edit handled; viewer and revoked-member writes rejected; no private Cache Storage leak. Browser fallback documented.

### Phase 07 — Logistics

Phases 04–07 are development baselines. See [migration order and acceptance plan](docs/phases/PHASE_07_REPORT.md). Hosted verification and UAT remain open.
CRUD item, category, quantity/unit, PIC, deadline, status, progress, estimated cost, linked task. Integrate local storage, outbox, realtime, activity. Prepare convert-to-expense form only after finance exists (hide unavailable action until then).

Gate: two clients update checklist, offline status persists, conflicts resolved, cross-tenant links rejected, zero-item progress and responsive view correct.

### Phase 08 — Finance and split engine
Define and review physical finance schema/RPC and financial locking strategy before migration. Add expenses, splits, categories, receipt attachments; integer-safe allocation functions for equal/selected/exact/weighted; server atomic validation/idempotency; linked task/logistics; own expense edit/void rules; financial audit, offline create (not edit/delete), provisional balances; privacy safeguards. Add tests for property/invariants and concurrent writes. Receipt upload online required for P0; offline blob storage P1.

Gate: split total exact for random test vectors, deterministic rounding, payer excluded supported, invalid/duplicate/wrong-tenant allocations rejected, linked cost counted once, retry-after-commit safe, rollback on split failure, pending vs confirmed UI clear. Add financial guards for member/workspace lifecycle.

### Phase 09 — Settlement
Implement balance query and pure greedy matching; payment method restricted access, partial payment, proof, reservations, settlement status and transactional confirm/reject/cancel rules. No gateway. Define locked expense edit behavior, confirmed record immutability, disputes and history. Validate concurrent submissions/confirmations and settlement-related lifecycle guards.

Gate: sum balances zero, suggested graph reproducible, partial and full settlement correct, only recipient confirms, concurrent excess/duplicate confirms rejected or idempotent, unresolved external payment clearly flagged, no confirmed payment offline, archive guard verified. V0.2 internal release.

### Phase 10 — MVP hardening and beta

Development baseline through Phase 10. See [manual migration order and beta gates](docs/phases/PHASE_10_REPORT.md). Hosted verification and manual sign-off are still required.
Perform RLS/storage/RPC security review with real roles, integration and E2E suite; offline conflict/retry/account switch/eviction tests; PWA install on supported devices; mobile and desktop UAT, accessibility and performance baseline, locale consistency, privacy/account export/deletion, safe logs and backup/restore review. Document staging/prod env, migrations, OAuth redirects, domain/manifest, rollback and known limitations. Deploy only with explicit authorization; production and beta not equivalent to preview.

Gate: all section 16 PRD MVP checks pass or explicitly scoped unsupported functionality is disclosed; no known high-risk security/financial defects, production smoke evidence, user acceptance and version tag. Do not treat a local build as deployment proof.

### Phase 11 — Budget and productivity
Budget/category estimates and actuals, calendar events/deadlines, notes versioning, file browser, offline comment/notes and local receipt blob support where tested. Reuse canonical financial records and existing permissions. Implement P1 scope in subphases if necessary.

Gate: budget never counts settlements, calendar timezone consistent, note conflicts handled, offline receipt upload deduplicated, quotas/private access enforced. Regression test core MVP.

### Phase 12 — Notifications and platform administration
Web Push/VAPID and cron reminders, preferences, retry/dedupe, safe notification body, admin role controls, metadata-only analytics, feedback, system health, audit. Validate real subscription/device display separately from push service acceptance. No hidden unrestricted private workspace access.

Gate: in-app and push flows tested where supported, schedule timezone and duplicate behavior verified, secrets server-only, admin privacy boundaries proven. Document required external cron/VAPID setup.

### Phase 13 — Visual polish and optimization

See [Phase 13 verification and migration order](docs/phases/PHASE_13_REPORT.md).
Implement original landing identity, final wordmark/assets, warm editorial theme, refined responsive layouts, tooltip and microinteractions, accessible transitions, optional lightweight hero movement. Lazy-load expensive modules, reduce bundle/hydration cost. Run measured before/after performance and contrast tests. Do not change core business logic for cosmetics.

Gate: reduced motion, keyboard, mobile, dark/light, no hydration mismatch; performance no unacceptable regression; asset licensing verified, no fake marketing claims.

### Phase 14 — Production release and feature freeze
Regression, end-to-end multi-account UAT, production smoke, security/audit/restore review, documentation, monitoring, changelog, user feedback channel, version tag and release branch. Review name/domain/trademark and legal/privacy/retention decisions. Document known limitations and rollback. Obtain explicit deployment/merge approval.

Gate: evidence links or paths, verified production URL and commit, actual migration status, no unresolved launch blockers. Feature freeze until bugfix/release decision.

### Phase 15 — Advanced features and monetization
Only after validated demand: reports PDF/WhatsApp summary, receipt OCR with explicit user confirmation, advanced budget/templates, timeline, recurring tasks, optional group chat/CRDT, subscription/per-workspace upgrade. No automatic billing design without approval. Ensure users can access financial history and complete obligations if premium expires.

Gate: separate PRD amendment, cost/benefit and privacy review, tests, pricing validation, explicit release approval.

## 4. Testing strategy

| Layer | Coverage |
|---|---|
| Unit | Money allocation, remainder, balance, greedy graph, state transitions, rank, permission predicates, queue backoff |
| Integration | Actual PostgreSQL constraints, RLS, RPC atomicity, invite/owner transactions, idempotency, storage permissions |
| Component | Form errors, role UI, task keyboard move, sync states, split preview, reduced motion |
| E2E | Two or more independent accounts, invite, realtime, offline/reconnect, finance/settle, invalid/expired auth |
| Security | Anonymous/nonmember/viewer/removed member, tampered IDs, direct writes, secrets, XSS, cache isolation |
| UAT | Student project, hiking, campus event; mobile/tablet/desktop, slow network, offline device |
| Performance | Baseline core web vitals/lab tests, large board, reconnect, drag smoothness, bundle comparison |

High-value test vectors: Rp1/3, Rp100.000/3, unequal weights with ties, payer excluded, exact sum mismatch, max allowed values, zero/negative input, duplicate participant, retry after lost response, simultaneous settlement submissions, two-tab queue, revoked user reconnect, offline reload, version migration, private receipt URL expiry. Use synthetic data and separate test accounts/projects. No personal financial data in fixtures. Record test command, result, environment and skipped tests; never fabricate results.

## 5. Branch / release convention

Suggested branches: `main` (protected release), `phase/01-foundation`, `phase/02-auth`, etc. Use `feat`, `fix`, `test`, `docs`, `refactor` commits. If working with collaborators, PRs and reviews preferred; user decides merge/deploy. Tag accepted milestones (`v0.1.0`, `v0.2.0`, `v1.0.0`) only when gates met. Maintain `docs/CHANGELOG.md`, `docs/adr/`, migration notes and phase reports. Never commit `.env.local`, secrets, private fixtures, generated logs or node_modules.

## 6. Phase report template

```markdown
# Phase XX — Name
## Scope implemented
## Files and migrations changed
## Business rules / security decisions
## Test commands and actual results
## Manual setup (if any)
## Known limitations / blockers
## Acceptance criteria (pass/fail/not tested)
## Suggested next phase (not started)
```

All timelines, actual workload, hosting cost and final table count remain unestimated until the detailed ERD and repository are available. This roadmap deliberately puts full admin, animation and premium functionality after the MVP; it does not reduce the agreed long-term product direction.
