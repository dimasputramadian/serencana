# Serencana — Coding Agent Instructions

Read these files before modifying the project: `PRD.md`, `DESIGN_SYSTEM.md`, `DEVELOPMENT_ROADMAP.md`. If stored in `docs/`, read them there instead. `PRD.md` is the product source of truth, design system is the visual source of truth, roadmap controls phase boundaries. Do not silently resolve conflicting requirements or implement a later phase without approval. Report conflicts and propose a minimal decision.

## Rules

- Work on the requested phase only. Inspect the repository and existing behavior first; preserve unrelated changes and user data.
- Use TypeScript, feature-based architecture, Supabase RLS and trusted transactional operations. Never expose server secrets or disable authorization to make a test pass.
- All tenant-linked IDs must be validated. Financial amounts use integer IDR and exact allocation; settlement confirmation is recipient-only and online. No wallet or payment gateway.
- Design offline-compatible data from foundation. Do not fake offline sync; use account-scoped IndexedDB, durable outbox, server idempotency, version checks, conflict UX and catch-up. Never silently overwrite conflicting financial records.
- Follow Warm Dark Editorial tokens, responsive layout and accessible interaction. Animation polish later; no heavy animation dependency or unrelated redesign. Show real loading/empty/error/offline states.
- Add tests for each feature and security invariant. Run applicable lint, typecheck, unit/integration/E2E and production build using actual repository scripts. Report exact results and what cannot be tested. Do not invent credentials, migrations applied, production deployment or test results.
- Use `.env.example` placeholders, redacted logs and migrations with clear ordering. No destructive commands, pushes, merges, production database changes or deployments unless explicitly authorized.
- At end of phase, provide changed files, decisions, tests, setup steps, blockers and acceptance checklist. Stop at phase boundary.

## Starter prompt for Codex

```text
We are building Serencana, an offline-capable collaborative groupware PWA with
Kanban, logistics, shared expenses and settlement. Read PRD.md,
DESIGN_SYSTEM.md, DEVELOPMENT_ROADMAP.md and AGENTS.md in full (root or docs/).
Treat them as the project specification. Do not implement the entire roadmap.

Start with Phase 00 only: inspect the current repository (if present), reconcile
requirements, prepare the detailed architecture decisions, ERD/data dictionary
for the foundation and tenant model, identify open finance/offline decisions,
and propose Phase 01 implementation steps and acceptance tests. Do not create all
database tables or build later modules yet. Do not overwrite existing files or
push, merge, deploy, or apply production migrations. If you find blockers or
conflicting requirements, document them clearly. Return the Phase 00 report and
stop for review.
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
